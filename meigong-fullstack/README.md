# 美工排期挂号系统（全栈版）

前端 + Cloudflare Worker API + Cloudflare D1 数据库，同源部署。

## 线上地址

- 正式域名：https://upwork.de5.net
- 备用地址：https://meigong.billerdeals.workers.dev

> 原域名 `meigong.poted.cc.cd` 及其所在根域 `poted.cc.cd` 已被网络层封锁（换 IP 无效），故迁移到 `upwork.de5.net`。数据仍在同一 D1，无需迁移。

## 演示账号

| 角色 | 用户名 | 密码 | 说明 |
|------|--------|------|------|
| 管理员 | `admin` | `admin123` | 张经理 |
| 美工 | `artist1` ~ `artist5` | `123456` | 张/李/王/赵/刘 设计师 |
| 业务 | `biz1` ~ `biz3` | `123456` | 陈/周/吴 经理 |

> **生产使用前请务必处理**：以上为初始演示账号，登录页不再显示。请在「用户管理」中修改密码或停用不需要的账号，并妥善保管 `admin` 账号。

## 功能

- 三角色登录：管理员 / 美工 / 业务
- 业务建单（可指定美工或挂「待接单」池）
- 美工接单、排期、提前开始、继续制作
- 任务状态流转：待接单 → 已排期 → 进行中 →（修改中）→ 验收中 → 已完成；支持暂停/恢复
- 任务转移（通知新美工与需求方）
- 调整排期、站内通知、按角色统计与负载条
- 用户自助修改密码；管理员可重置他人密码（会强制该用户重新登录）
- 管理员可创建账号（美工/业务/管理员）并启用/停用账号
- 任务按角色隔离：美工只见自己的任务＋待接单池；业务只见自己发布的；管理员见全部
- 管理员「任务总览」可按视角（全部/按美工/按业务）、具体人、状态筛选
- 多人协作：每 30 秒自动同步最新数据
- 并发保护：任务带版本号，冲突时提示「已被他人修改」

## 技术架构

```
浏览器（静态页面 + fetch）
   │  /api/*            └── 静态资源
   ▼
Cloudflare Worker  meigong
   │  D1 绑定 DB
   ▼
Cloudflare D1  meigong（区域 APAC）
```

- `wrangler.toml` — Worker 配置（静态资源目录 `./public` + D1 绑定）
- `src/index.js` — 全部 API（鉴权、用户、任务、状态机、通知、附件）
- `schema.sql` — 数据库表结构
- `gen-seed.mjs` / `seed.sql` — 演示数据（含 PBKDF2 密码哈希）
- `public/` — 前端（`index.html`、`css/`、`js/app.js`、`js/data.js`）

## API 一览

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/login` | 登录，返回 token |
| POST | `/api/logout` | 退出 |
| GET | `/api/me` | 当前用户 |
| POST | `/api/password` | 自助修改密码 `{old_password,new_password}` |
| POST | `/api/users/:id/password` | 管理员重置他人密码 `{new_password}`（仅 admin，失效其会话） |
| POST | `/api/users` | 管理员创建账号 `{name,role,username,password,company?,skills?}`（仅 admin） |
| POST | `/api/users/:id/active` | 管理员启用/停用账号 `{active}`（仅 admin，停用会失效其会话） |
| GET | `/api/users?role=` | 用户列表 |
| GET | `/api/artists/workload` | 各美工负载聚合（不含任务明细） |
| GET | `/api/tasks?artist_id=&business_id=&status=` | 任务列表（按角色自动限定范围，admin 才支持传筛选） |
| POST | `/api/tasks` | 创建任务 |
| PUT | `/api/tasks/:id` | 更新任务（含 schedule，需带 version） |
| POST | `/api/tasks/:id/status` | 状态流转 |
| POST | `/api/tasks/:id/pause` | 暂停 |
| POST | `/api/tasks/:id/resume` | 恢复 |
| POST | `/api/tasks/:id/transfer` | 转移给其他美工 |
| GET | `/api/notifications` | 通知列表 |
| POST | `/api/notifications/read` | 全部标记已读 |
| POST | `/api/upload` | 上传附件 `{name,type,data(base64)}`，单文件 ≤ 1MB，返回 `{file:{key,name,size,type}}` |
| GET | `/api/files/:id` | 下载附件（需带 token，返回原文件+原始文件名） |

除 `login` 外均需请求头 `Authorization: Bearer <token>`。登录会话有效期 30 天。

## 权限说明

- **任务可见范围**：`artist` 只见自己的任务＋未指派的待接单池；`business` 只见自己发布的；`admin` 见全部。
- **创建任务**：仅 `business` / `admin`。
- **修改排期**：仅 `admin` 或该任务的所属美工。
- **状态流转**：受状态机约束（见 `src/index.js` 的 `TRANSITIONS`）；美工可接单未指派任务，业务仅负责验收环节。
- **重置密码**：仅 `admin`。

## 本地开发 / 部署

需要 Node 18+，使用 `npx wrangler`。

```powershell
# 设置凭证（切勿提交到仓库）
$env:CLOUDFLARE_API_TOKEN = "你的Token"
$env:CLOUDFLARE_ACCOUNT_ID = "e0f9b3425a5ae65a667e4a72fcb3b336"

# 部署（Worker + 静态资源）
npx wrangler@3 deploy

# 本地预览
npx wrangler@3 dev
```

### 重新初始化数据库（会清空数据）

```powershell
npx wrangler@3 d1 execute meigong --remote --file=schema.sql
node gen-seed.mjs
npx wrangler@3 d1 execute meigong --remote --file=seed.sql
```

### 修改密码

密码用 PBKDF2-SHA256（10 万次迭代）+ 随机盐存储。生成新密码行：

```powershell
node -e "import('./gen-seed.mjs')"  # 参考 gen-seed.mjs 中的 hashPassword 逻辑自行生成 INSERT
```

或直接用 `npx wrangler d1 execute meigong --remote --command "..."` 执行 `UPDATE`。

## 待办 / 安全提醒

- 部署使用的 API Token 已在会话中暴露，用完请到 Cloudflare 控制台**删除或轮换**该 Token。
- 附件当前存于 D1（`files` 表，base64），**单文件上限 1MB**，每个任务最多 20 个；适用于参考图、PDF、文档等中小文件。
- 若后续开通 R2（需绑定信用卡），可将 `files.data` 换成对象存储：上传接口写入 R2，下载接口改读 R2，前端无需改动；届时可放宽 1MB 限制。
- 如需按角色限制 `GET /api/tasks` 的可见范围（已实现），逻辑见 `src/index.js`。
