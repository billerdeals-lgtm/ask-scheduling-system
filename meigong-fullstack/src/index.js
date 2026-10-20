// ============================================================
// 美工排期挂号系统 · Cloudflare Worker API
// 同源托管前端静态资源（ASSETS）+ /api/* 接口 + D1 数据库
// ============================================================

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env, url);
      } catch (e) {
        return err('服务器错误：' + (e && e.message ? e.message : String(e)), 500);
      }
    }
    // 非 API：交给静态资源
    return env.ASSETS.fetch(request);
  }
};

/* ---------------- 基础工具 ---------------- */
const enc = new TextEncoder();
const MAX_FILE_SIZE = 1024 * 1024; // 单文件上限 1MB

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' }
  });
}
function err(msg, status = 400) { return json({ error: msg }, status); }

function b64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}
function unb64(str) { return Uint8Array.from(atob(str), c => c.charCodeAt(0)); }

async function hashPassword(password, saltB64) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
  return { hash: b64(bits), salt: b64(salt) };
}
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function verifyPassword(password, saltB64, hashB64) {
  const { hash } = await hashPassword(password, saltB64);
  return safeEqual(hash, hashB64);
}
function randomToken() {
  const a = crypto.getRandomValues(new Uint8Array(32));
  return b64(a).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function uid(prefix) {
  return (prefix || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ---------------- 鉴权 ---------------- */
async function getAuthUser(request, env) {
  const h = request.headers.get('authorization') || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  const token = m[1].trim();
  const row = await env.DB.prepare(
    'SELECT s.token, s.expires_at, u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?'
  ).bind(token).first();
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
    return null;
  }
  return row;
}

/* ---------------- 序列化 ---------------- */
function rowToTask(r) {
  if (!r) return null;
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    type: r.type,
    priority: r.priority,
    status: r.status,
    artist_id: r.artist_id,
    business_id: r.business_id,
    created_at: r.created_at,
    deadline: r.deadline,
    estimated_hours: r.estimated_hours,
    actual_hours: r.actual_hours,
    paused_at: r.paused_at,
    pause_reason: r.pause_reason,
    completed_at: r.completed_at,
    schedule: safeParse(r.schedule, []),
    comments: safeParse(r.comments, []),
    attachments: safeParse(r.attachments, []),
    version: r.version,
    updated_at: r.updated_at
  };
}
function rowToUser(r) {
  if (!r) return null;
  return {
    id: r.id, name: r.name, role: r.role, company: r.company,
    skills: safeParse(r.skills, []), active: r.active
  };
}
function safeParse(s, fb) {
  try { return JSON.parse(s); } catch (e) { return fb; }
}

/* ---------------- 状态机 ---------------- */
const TRANSITIONS = {
  pending:     ['scheduled'],
  scheduled:   ['in_progress', 'pending'],
  in_progress: ['revision', 'review', 'paused'],
  revision:    ['in_progress', 'review', 'paused'],
  paused:      ['in_progress'],
  review:      ['completed', 'in_progress'],
  completed:   []
};
function canTransition(from, to) {
  return (TRANSITIONS[from] || []).indexOf(to) >= 0;
}

/* 校验：谁有权读取任务 */
function canRead(user, task) {
  if (user.role === 'admin') return true;
  if (user.role === 'business') return task.business_id === user.id;
  if (user.role === 'artist') return task.artist_id === user.id || (task.status === 'pending' && !task.artist_id);
  return false;
}

/* 校验：谁有权对任务执行目标状态变更 */
function canAct(user, task, to) {
  if (user.role === 'admin') return true;
  if (user.role === 'artist') {
    if (task.artist_id === user.id) return true;
    // 可接单：待接单池中未指派的任务
    if (task.status === 'pending' && !task.artist_id && to === 'scheduled') return true;
    return false; // 美工对本人任务的流转由状态机约束
  }
  if (user.role === 'business') {
    if (task.business_id !== user.id) return false;
    // 业务只负责验收环节
    return to === 'completed' || (task.status === 'review' && to === 'in_progress');
  }
  return false;
}

/* 校验新密码强度 */
function checkPassword(newPwd) {
  if (typeof newPwd !== 'string' || newPwd.length < 6) return '新密码至少 6 位';
  if (newPwd.length > 72) return '新密码过长';
  return null;
}

/* ---------------- 通知 ---------------- */
async function notify(env, userId, title, content) {
  if (!userId) return;
  await env.DB.prepare(
    'INSERT INTO notifications (id, user_id, title, content, time, read) VALUES (?, ?, ?, ?, ?, 0)'
  ).bind(uid('n_'), userId, title, content, nowStr()).run();
}
function nowStr() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/* ---------------- 路由 ---------------- */
async function handleApi(request, env, url) {
  const path = url.pathname.replace(/\/+$/, '');
  const method = request.method.toUpperCase();
  const q = url.searchParams;

  // ---- 公开接口 ----
  if (path === '/api/health') return json({ ok: true, ts: Date.now() });

  if (path === '/api/login' && method === 'POST') {
    const body = await readJson(request);
    const username = (body.username || '').trim();
    const password = body.password || '';
    if (!username || !password) return err('请输入用户名和密码');
    const u = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username).first();
    if (!u) return err('用户名或密码错误', 401);
    const ok = await verifyPassword(password, u.password_salt, u.password_hash);
    if (!ok) return err('用户名或密码错误', 401);
    if (!u.active) return err('账号已停用', 403);
    const token = randomToken();
    const expires = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
    await env.DB.prepare(
      'INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)'
    ).bind(token, u.id, expires).run();
    return json({ token, user: rowToUser(u) });
  }

  // ---- 以下需要登录 ----
  const user = await getAuthUser(request, env);
  if (!user) return err('未登录或登录已过期', 401);

  if (path === '/api/logout' && method === 'POST') {
    const h = request.headers.get('authorization') || '';
    const token = (h.match(/^Bearer\s+(.+)$/i) || [])[1];
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
    return json({ ok: true });
  }

  if (path === '/api/me' && method === 'GET') {
    return json({ user: rowToUser(user) });
  }

  // ---- 用户 ----
  if (path === '/api/users' && method === 'GET') {
    const role = q.get('role');
    const where = [];
    const binds = [];
    if (role) { where.push('role = ?'); binds.push(role); }
    if (user.role !== 'admin') where.push('active = 1'); // 管理员可见停用账号
    const sql = 'SELECT * FROM users' + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY role, id';
    const rows = await env.DB.prepare(sql).bind(...binds).all();
    return json({ users: (rows.results || []).map(rowToUser) });
  }

  // 管理员创建账号
  if (path === '/api/users' && method === 'POST') {
    if (user.role !== 'admin') return err('仅管理员可创建账号', 403);
    const body = await readJson(request);
    const name = (body.name || '').trim();
    const username = (body.username || '').trim();
    const role = body.role;
    if (!name) return err('请填写姓名');
    if (!username) return err('请填写登录用户名');
    if (username.length < 3 || username.length > 32) return err('用户名需 3~32 个字符');
    if (!['admin', 'artist', 'business'].includes(role)) return err('角色不合法');
    const bad = checkPassword(body.password);
    if (bad) return err(bad);
    const exists = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(username).first();
    if (exists) return err('用户名已存在', 409);
    const skills = Array.isArray(body.skills)
      ? body.skills
      : (typeof body.skills === 'string' && body.skills.trim()
        ? body.skills.split(/[，,、\s]+/).filter(Boolean) : []);
    const id = uid('u_');
    const { hash, salt } = await hashPassword(body.password);
    await env.DB.prepare(
      'INSERT INTO users (id,name,role,company,skills,username,password_hash,password_salt,active,created_at) VALUES (?,?,?,?,?,?,?,?,1,?)'
    ).bind(id, name, role, body.company ? String(body.company).trim() : null,
      JSON.stringify(skills), username, hash, salt, nowStr()).run();
    const created = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
    return json({ user: rowToUser(created) }, 201);
  }

  // 管理员启用/停用账号
  const mUserActive = path.match(/^\/api\/users\/([^/]+)\/active$/);
  if (mUserActive && method === 'POST') {
    if (user.role !== 'admin') return err('仅管理员可操作', 403);
    const targetId = mUserActive[1];
    if (targetId === user.id) return err('不能停用当前登录账号');
    const target = await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(targetId).first();
    if (!target) return err('用户不存在', 404);
    const body = await readJson(request);
    const active = body.active ? 1 : 0;
    await env.DB.prepare('UPDATE users SET active = ? WHERE id = ?').bind(active, targetId).run();
    if (!active) await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(targetId).run();
    return json({ ok: true, active: !!active });
  }

  // 管理员重置他人密码（同时失效其所有会话）
  const mUserPwd = path.match(/^\/api\/users\/([^/]+)\/password$/);
  if (mUserPwd && method === 'POST') {
    if (user.role !== 'admin') return err('仅管理员可重置他人密码', 403);
    const targetId = mUserPwd[1];
    const target = await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(targetId).first();
    if (!target) return err('用户不存在', 404);
    const body = await readJson(request);
    const bad = checkPassword(body.new_password);
    if (bad) return err(bad);
    const { hash, salt } = await hashPassword(body.new_password);
    await env.DB.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?')
      .bind(hash, salt, targetId).run();
    await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(targetId).run();
    return json({ ok: true });
  }

  // 自助修改密码
  if (path === '/api/password' && method === 'POST') {
    const body = await readJson(request);
    const bad = checkPassword(body.new_password);
    if (bad) return err(bad);
    const u = await env.DB.prepare('SELECT password_salt, password_hash FROM users WHERE id = ?').bind(user.id).first();
    const ok = await verifyPassword(body.old_password || '', u.password_salt, u.password_hash);
    if (!ok) return err('原密码不正确', 400);
    const { hash, salt } = await hashPassword(body.new_password);
    await env.DB.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?')
      .bind(hash, salt, user.id).run();
    return json({ ok: true });
  }

  // 各美工负载聚合（不含任务明细）
  if (path === '/api/artists/workload' && method === 'GET') {
    const artists = await env.DB.prepare("SELECT id, name FROM users WHERE role = 'artist' AND active = 1 ORDER BY id").all();
    const rows = await env.DB.prepare(
      "SELECT artist_id, estimated_hours, schedule FROM tasks WHERE artist_id IS NOT NULL AND status NOT IN ('completed','pending')"
    ).all();
    const { start, end } = currentWeekRange();
    const map = {};
    for (const a of (artists.results || [])) {
      map[a.id] = { artist_id: a.id, name: a.name, activeTaskCount: 0, totalEstimatedHours: 0, weekHours: 0, loadPercentage: 0 };
    }
    for (const t of (rows.results || [])) {
      const w = map[t.artist_id];
      if (!w) continue;
      w.activeTaskCount += 1;
      w.totalEstimatedHours += t.estimated_hours || 0;
      for (const s of safeParse(t.schedule, [])) {
        if (s.date >= start && s.date <= end) w.weekHours += s.hours || 0;
      }
    }
    const workloads = Object.values(map).map(w => ({
      ...w,
      loadPercentage: Math.min(100, Math.round((w.weekHours / 40) * 100))
    }));
    return json({ workloads });
  }

  // ---- 通知 ----
  if (path === '/api/notifications' && method === 'GET') {
    const rows = await env.DB.prepare(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY time DESC LIMIT 100'
    ).bind(user.id).all();
    return json({ notifications: (rows.results || []).map(n => ({ ...n, read: !!n.read })) });
  }
  if (path === '/api/notifications/read' && method === 'POST') {
    await env.DB.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').bind(user.id).run();
    return json({ ok: true });
  }

  // ---- 附件上传 / 下载（存 D1，单文件 ≤ 1MB） ----
  if (path === '/api/upload' && method === 'POST') {
    const body = await readJson(request);
    const name = (body.name || '').trim();
    let data = body.data || '';
    if (!name) return err('缺少文件名');
    if (!data) return err('缺少文件内容');
    data = String(data).replace(/^data:[^;]*;base64,/, '');
    const pad = (data.match(/=+$/) || [''])[0].length;
    const size = Math.floor(data.length * 3 / 4) - pad;
    if (size <= 0) return err('文件内容无效');
    if (size > MAX_FILE_SIZE) return err('单个文件不能超过 1MB', 413);
    const type = body.type || 'application/octet-stream';
    const id = uid('f_');
    await env.DB.prepare(
      'INSERT INTO files (id,name,type,size,data,owner_id,created_at) VALUES (?,?,?,?,?,?,?)'
    ).bind(id, name, type, size, data, user.id, nowStr()).run();
    return json({ file: { key: id, name, size, type } }, 201);
  }

  const mFile = path.match(/^\/api\/files\/([^/]+)$/);
  if (mFile && method === 'GET') {
    const f = await env.DB.prepare('SELECT id,name,type,data FROM files WHERE id = ?').bind(mFile[1]).first();
    if (!f) return err('文件不存在', 404);
    let bytes;
    try {
      bytes = Uint8Array.from(atob(f.data), c => c.charCodeAt(0));
    } catch (e) {
      return err('文件数据损坏', 500);
    }
    return new Response(bytes, {
      headers: {
        'content-type': f.type || 'application/octet-stream',
        'content-disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(f.name),
        'content-length': String(bytes.length),
        'cache-control': 'private, max-age=86400',
        'x-content-type-options': 'nosniff'
      }
    });
  }

  // ---- 任务集合 ----
  if (path === '/api/tasks' && method === 'GET') {
    const clauses = [];
    const binds = [];
    const status = q.get('status');

    // 角色作用域：非管理员只能看到与自己相关的任务
    if (user.role === 'artist') {
      clauses.push("(artist_id = ? OR (status = 'pending' AND artist_id IS NULL))");
      binds.push(user.id);
    } else if (user.role === 'business') {
      clauses.push('business_id = ?');
      binds.push(user.id);
    } else {
      // admin：尊重传入的筛选条件
      const artistId = q.get('artist_id');
      const businessId = q.get('business_id');
      if (artistId) { clauses.push('artist_id = ?'); binds.push(artistId); }
      if (businessId) { clauses.push('business_id = ?'); binds.push(businessId); }
    }

    if (status && status !== 'all') {
      if (status === 'in_progress') {
        clauses.push("status IN ('in_progress','revision')");
      } else {
        clauses.push('status = ?'); binds.push(status);
      }
    }
    const sql = 'SELECT * FROM tasks' + (clauses.length ? ' WHERE ' + clauses.join(' AND ') : '') + ' ORDER BY created_at DESC';
    const rows = await env.DB.prepare(sql).bind(...binds).all();
    return json({ tasks: (rows.results || []).map(rowToTask) });
  }

  if (path === '/api/tasks' && method === 'POST') {
    if (user.role !== 'business' && user.role !== 'admin') return err('仅业务或管理员可创建任务', 403);
    const body = await readJson(request);
    if (!body.title) return err('任务名称必填');
    const id = uid('task_');
    const status = body.artist_id ? 'scheduled' : 'pending';
    const schedule = body.artist_id ? genSchedule(body.estimated_hours) : [];
    await env.DB.prepare(
      `INSERT INTO tasks (id,title,description,type,priority,status,artist_id,business_id,created_at,deadline,
        estimated_hours,actual_hours,schedule,comments,attachments,version,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)`
    ).bind(
      id, body.title, body.description || '', body.type || '', body.priority || 'P2', status,
      body.artist_id || null, user.id, nowStr().slice(0, 10), body.deadline || null,
      Number(body.estimated_hours) || 0, 0, JSON.stringify(schedule), '[]',
      JSON.stringify(body.attachments || []), nowStr()
    ).run();
    if (body.artist_id) {
      await notify(env, body.artist_id, '新任务分配', `您有一个新任务：${body.title}`);
    } else {
      const artists = await env.DB.prepare("SELECT id FROM users WHERE role='artist' AND active=1").all();
      for (const a of (artists.results || [])) {
        await notify(env, a.id, '新任务待接单', `有新任务待接单：${body.title}`);
      }
    }
    const task = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?').bind(id).first();
    return json({ task: rowToTask(task) }, 201);
  }

  // ---- 单任务 ----
  const mTask = path.match(/^\/api\/tasks\/([^/]+)$/);
  if (mTask) {
    const taskId = mTask[1];
    const task = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?').bind(taskId).first();
    if (!task) return err('任务不存在', 404);

    if (method === 'GET') {
      if (!canRead(user, task)) return err('无权访问该任务', 403);
      return json({ task: rowToTask(task) });
    }

    if (method === 'PUT') {
      if (user.role !== 'admin' && task.artist_id !== user.id) return err('无权修改该任务', 403);
      const body = await readJson(request);
      // 乐观锁
      if (body.version != null && Number(body.version) !== task.version) {
        return err('任务已被他人修改，请刷新后重试', 409);
      }
      const fields = ['title', 'description', 'type', 'priority', 'deadline', 'estimated_hours', 'actual_hours'];
      const sets = [];
      const binds = [];
      for (const f of fields) {
        if (body[f] !== undefined) { sets.push(`${f} = ?`); binds.push(body[f]); }
      }
      if (body.schedule !== undefined) { sets.push('schedule = ?'); binds.push(JSON.stringify(body.schedule)); }
      if (body.attachments !== undefined) { sets.push('attachments = ?'); binds.push(JSON.stringify(body.attachments)); }
      if (!sets.length) return json({ task: rowToTask(task) });
      sets.push('version = version + 1', 'updated_at = ?'); binds.push(nowStr());
      binds.push(taskId, task.version);
      const res = await env.DB.prepare(
        `UPDATE tasks SET ${sets.join(', ')} WHERE id = ? AND version = ?`
      ).bind(...binds).run();
      if (!res.meta || res.meta.changes === 0) return err('任务已被他人修改，请刷新后重试', 409);
      const updated = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?').bind(taskId).first();
      return json({ task: rowToTask(updated) });
    }
  }

  // ---- 状态流转 ----
  const mStatus = path.match(/^\/api\/tasks\/([^/]+)\/status$/);
  if (mStatus && method === 'POST') {
    const taskId = mStatus[1];
    const task = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?').bind(taskId).first();
    if (!task) return err('任务不存在', 404);
    const body = await readJson(request);
    const to = body.status;
    if (!to) return err('缺少目标状态');
    if (!canTransition(task.status, to)) return err(`不允许从「${task.status}」流转到「${to}」`, 409);
    if (!canAct(user, task, to)) return err('无权执行该操作', 403);

    const updates = { status: to };
    const comments = safeParse(task.comments, []);
    if (body.comment) comments.push({ user: user.id, content: body.comment, time: nowStr() });
    if (to === 'completed') updates.completed_at = nowStr().slice(0, 10);
    if (to === 'pending') { updates.artist_id = null; updates.schedule = '[]'; }
    // 接单：把待接单池任务指派给当前美工并生成排期
    if (to === 'scheduled' && task.status === 'pending' && !task.artist_id && user.role === 'artist') {
      updates.artist_id = user.id;
      updates.schedule = JSON.stringify(genSchedule(task.estimated_hours));
    }

    await env.DB.prepare(
      `UPDATE tasks SET status=?, completed_at=?, artist_id=?, schedule=?, comments=?, version=version+1, updated_at=?
       WHERE id=?`
    ).bind(
      updates.status, updates.completed_at !== undefined ? updates.completed_at : task.completed_at,
      updates.artist_id !== undefined ? updates.artist_id : task.artist_id,
      updates.schedule !== undefined ? updates.schedule : task.schedule,
      JSON.stringify(comments), nowStr(), taskId
    ).run();

    // 通知
    const label = { scheduled: '已接单', in_progress: '进行中', revision: '修改中', review: '待验收', completed: '已完成', pending: '已退回待接单' }[to] || to;
    if (task.business_id && task.business_id !== user.id) {
      await notify(env, task.business_id, '任务状态更新', `「${task.title}」${label}`);
    }
    if (task.artist_id && task.artist_id !== user.id) {
      await notify(env, task.artist_id, '任务状态更新', `「${task.title}」${label}`);
    }
    const updated = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?').bind(taskId).first();
    return json({ task: rowToTask(updated) });
  }

  // ---- 暂停 ----
  const mPause = path.match(/^\/api\/tasks\/([^/]+)\/pause$/);
  if (mPause && method === 'POST') {
    const taskId = mPause[1];
    const task = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?').bind(taskId).first();
    if (!task) return err('任务不存在', 404);
    if (user.role !== 'admin' && task.artist_id !== user.id) return err('无权操作', 403);
    if (!canTransition(task.status, 'paused') && task.status !== 'paused') return err('当前状态不可暂停', 409);
    const body = await readJson(request);
    const reason = (body.reason || '').trim();
    if (!reason) return err('请填写暂停原因');
    const comments = safeParse(task.comments, []);
    comments.push({ user: user.id, content: `任务暂停：${reason}`, time: nowStr() });
    await env.DB.prepare(
      'UPDATE tasks SET status=?, paused_at=?, pause_reason=?, comments=?, version=version+1, updated_at=? WHERE id=?'
    ).bind('paused', nowStr(), reason, JSON.stringify(comments), nowStr(), taskId).run();
    if (task.business_id) await notify(env, task.business_id, '任务已暂停', `「${task.title}」暂停：${reason}`);
    const updated = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?').bind(taskId).first();
    return json({ task: rowToTask(updated) });
  }

  // ---- 恢复 ----
  const mResume = path.match(/^\/api\/tasks\/([^/]+)\/resume$/);
  if (mResume && method === 'POST') {
    const taskId = mResume[1];
    const task = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?').bind(taskId).first();
    if (!task) return err('任务不存在', 404);
    if (user.role !== 'admin' && task.artist_id !== user.id) return err('无权操作', 403);
    if (task.status !== 'paused') return err('任务未处于暂停状态', 409);
    const comments = safeParse(task.comments, []);
    comments.push({ user: user.id, content: '任务已恢复', time: nowStr() });
    await env.DB.prepare(
      'UPDATE tasks SET status=?, paused_at=NULL, pause_reason=NULL, comments=?, version=version+1, updated_at=? WHERE id=?'
    ).bind('in_progress', JSON.stringify(comments), nowStr(), taskId).run();
    const updated = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?').bind(taskId).first();
    return json({ task: rowToTask(updated) });
  }

  // ---- 转移 ----
  const mTransfer = path.match(/^\/api\/tasks\/([^/]+)\/transfer$/);
  if (mTransfer && method === 'POST') {
    const taskId = mTransfer[1];
    const task = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?').bind(taskId).first();
    if (!task) return err('任务不存在', 404);
    if (user.role !== 'admin' && task.artist_id !== user.id) return err('无权操作', 403);
    const body = await readJson(request);
    const newArtistId = body.artist_id;
    if (!newArtistId) return err('请选择目标美工');
    if (!['pending', 'completed'].includes(task.status)) {
      // ok
    }
    const target = await env.DB.prepare("SELECT * FROM users WHERE id = ? AND role = 'artist'").bind(newArtistId).first();
    if (!target) return err('目标美工不存在', 404);
    const schedule = genSchedule(task.estimated_hours);
    const comments = safeParse(task.comments, []);
    comments.push({ user: user.id, content: `任务转移给${target.name}${body.reason ? '：' + body.reason : ''}`, time: nowStr() });
    await env.DB.prepare(
      'UPDATE tasks SET artist_id=?, status=?, schedule=?, comments=?, version=version+1, updated_at=? WHERE id=?'
    ).bind(newArtistId, 'scheduled', JSON.stringify(schedule), JSON.stringify(comments), nowStr(), taskId).run();
    await notify(env, newArtistId, '任务转移', `您有一个新任务：${task.title}`);
    if (task.business_id) await notify(env, task.business_id, '任务转移通知', `任务「${task.title}」已转移给${target.name}`);
    const updated = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?').bind(taskId).first();
    return json({ task: rowToTask(updated) });
  }

  return err('接口不存在：' + method + ' ' + path, 404);
}

async function readJson(request) {
  try { return await request.json(); } catch (e) { return {}; }
}

/* 本周（周一~周五）日期范围，格式 YYYY-MM-DD */
function currentWeekRange() {
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  const fmt = (d) => d.toISOString().slice(0, 10);
  return { start: fmt(monday), end: fmt(friday) };
}

/* 依预估工时生成排期（从明天起，每天最多 8 小时，跳过周末） */
function genSchedule(hours) {
  const total = Number(hours) || 0;
  if (total <= 0) return [];
  const out = [];
  let remain = total;
  const d = new Date();
  d.setDate(d.getDate() + 1);
  let guard = 0;
  while (remain > 0 && guard++ < 60) {
    const day = d.getDay();
    if (day !== 0 && day !== 6) {
      const h = Math.min(8, remain);
      out.push({ date: d.toISOString().slice(0, 10), hours: h });
      remain -= h;
    }
    d.setDate(d.getDate() + 1);
  }
  return out;
}
