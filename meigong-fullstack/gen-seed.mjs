// 生成 seed.sql：用户（PBKDF2 密码哈希）+ 演示任务
// 运行：node gen-seed.mjs > seed.sql
import { writeFileSync } from 'node:fs';

const enc = new TextEncoder();
function b64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return Buffer.from(s, 'binary').toString('base64');
}
async function hashPassword(password, saltB64) {
  const salt = saltB64 ? Uint8Array.from(Buffer.from(saltB64, 'base64')) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
  return { hash: b64(bits), salt: Buffer.from(salt).toString('base64') };
}
function esc(s) { return "'" + String(s).replace(/'/g, "''") + "'"; }

const users = [
  { id: 'admin1', name: '张经理', role: 'admin', company: null, skills: [], username: 'admin', password: 'admin123' },
  { id: 'artist1', name: '张设计师', role: 'artist', company: null, skills: ['Logo', 'VI'], username: 'artist1', password: '123456' },
  { id: 'artist2', name: '李设计师', role: 'artist', company: null, skills: ['海报', 'Banner'], username: 'artist2', password: '123456' },
  { id: 'artist3', name: '王设计师', role: 'artist', company: null, skills: ['包装', '画册'], username: 'artist3', password: '123456' },
  { id: 'artist4', name: '赵设计师', role: 'artist', company: null, skills: ['名片', '宣传单'], username: 'artist4', password: '123456' },
  { id: 'artist5', name: '刘设计师', role: 'artist', company: null, skills: ['UI', '网页'], username: 'artist5', password: '123456' },
  { id: 'biz1', name: '陈经理', role: 'business', company: '公司A', skills: [], username: 'biz1', password: '123456' },
  { id: 'biz2', name: '周经理', role: 'business', company: '公司B', skills: [], username: 'biz2', password: '123456' },
  { id: 'biz3', name: '吴经理', role: 'business', company: '公司C', skills: [], username: 'biz3', password: '123456' }
];

let out = '-- 自动生成，请勿手改\n';

for (const u of users) {
  const { hash, salt } = await hashPassword(u.password);
  out += `INSERT OR REPLACE INTO users (id,name,role,company,skills,username,password_hash,password_salt,active)\n` +
    `VALUES (${esc(u.id)},${esc(u.name)},${esc(u.role)},${u.company ? esc(u.company) : 'NULL'},${esc(JSON.stringify(u.skills))},${esc(u.username)},${esc(hash)},${esc(salt)},1);\n`;
}

// 演示任务（覆盖各状态，主要挂在 artist3 便于测试）
const D = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const T = [
  { id: 'task001', title: '新品牌Logo设计', desc: '为公司A设计全新品牌Logo，简洁现代，体现科技感', type: 'Logo', pri: 'P0', status: 'pending', artist: null, biz: 'biz1', est: 16, act: 0, sched: [] },
  { id: 'task002', title: '产品海报设计', desc: '为新产品设计宣传海报，用于线上推广', type: '海报', pri: 'P1', status: 'scheduled', artist: 'artist3', biz: 'biz1', est: 8, act: 0, sched: [{ date: D(1), hours: 4 }, { date: D(2), hours: 4 }] },
  { id: 'task003', title: '名片设计', desc: '为新入职员工设计名片', type: '名片', pri: 'P2', status: 'scheduled', artist: 'artist3', biz: 'biz2', est: 4, act: 0, sched: [{ date: D(3), hours: 4 }] },
  { id: 'task004', title: '产品包装设计', desc: '为新品设计外包装，体现产品特点', type: '包装', pri: 'P1', status: 'in_progress', artist: 'artist3', biz: 'biz2', est: 24, act: 12, sched: [{ date: D(1), hours: 8 }, { date: D(2), hours: 4 }] },
  { id: 'task007', title: '活动展架设计', desc: '为线下活动设计展架，突出活动主题', type: '展架', pri: 'P2', status: 'paused', artist: 'artist3', biz: 'biz1', est: 8, act: 2, sched: [{ date: D(4), hours: 4 }, { date: D(5), hours: 4 }], paused_at: D(0), pause_reason: '等待客户提供活动详细信息' },
  { id: 'task008', title: '企业文化墙设计', desc: '设计公司文化墙，展示企业价值观', type: '文化墙', pri: 'P1', status: 'revision', artist: 'artist3', biz: 'biz3', est: 16, act: 10, sched: [{ date: D(1), hours: 4 }, { date: D(2), hours: 2 }] },
  { id: 'task009', title: '产品说明书设计', desc: '设计新产品使用说明书', type: '说明书', pri: 'P2', status: 'review', artist: 'artist3', biz: 'biz1', est: 12, act: 11, sched: [{ date: D(1), hours: 6 }] },
  { id: 'task005', title: '宣传单设计', desc: '为线下活动设计宣传单页', type: '宣传单', pri: 'P3', status: 'completed', artist: 'artist3', biz: 'biz3', est: 6, act: 5, sched: [{ date: D(-5), hours: 5 }], completed_at: D(-2) },
  { id: 'task006', title: 'APP界面设计', desc: '设计新的移动端APP界面', type: 'UI设计', pri: 'P0', status: 'in_progress', artist: 'artist5', biz: 'biz3', est: 32, act: 20, sched: [{ date: D(1), hours: 8 }, { date: D(2), hours: 8 }] }
];

for (const t of T) {
  const comments = [];
  if (t.status === 'paused') comments.push({ user: 'artist3', content: '任务暂停：' + t.pause_reason, time: new Date().toLocaleString('zh-CN') });
  out += `INSERT OR REPLACE INTO tasks (id,title,description,type,priority,status,artist_id,business_id,created_at,deadline,estimated_hours,actual_hours,paused_at,pause_reason,completed_at,schedule,comments,attachments,version,updated_at)\n` +
    `VALUES (${esc(t.id)},${esc(t.title)},${esc(t.desc)},${esc(t.type)},${esc(t.pri)},${esc(t.status)},` +
    `${t.artist ? esc(t.artist) : 'NULL'},${esc(t.biz)},${esc(D(-8))},${esc(D(7))},${t.est},${t.act},` +
    `${t.paused_at ? esc(t.paused_at) : 'NULL'},${t.pause_reason ? esc(t.pause_reason) : 'NULL'},${t.completed_at ? esc(t.completed_at) : 'NULL'},` +
    `${esc(JSON.stringify(t.sched))},${esc(JSON.stringify(comments))},'[]',1,${esc(new Date().toISOString())});\n`;
}

writeFileSync(new URL('./seed.sql', import.meta.url), out, 'utf8');
console.log('seed.sql 已生成，共', users.length, '个用户，', T.length, '个任务');
