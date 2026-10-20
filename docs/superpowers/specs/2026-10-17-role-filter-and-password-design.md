# 设计：任务按角色过滤 + 修改密码

日期：2026-10-17
范围：`meigong-fullstack`（Worker `src/index.js` + `public/` 前端）

## 目标

1. 服务端按登录用户角色限制任务可见范围，杜绝越权读取。
2. 界面提供按美工/业务/状态筛选任务的能力（管理员视角）。
3. 用户可自助修改密码；管理员可重置他人密码。

## 权限模型

`GET /api/tasks` 依据 token 所属用户角色自动限定：

| 角色 | 可见范围 |
|------|----------|
| admin | 全部任务，支持任意 `artist_id` / `business_id` / `status` 筛选 |
| artist | `artist_id = 自己` 或 （`status='pending'` 且 `artist_id IS NULL`）；忽略传入的他人 id 参数 |
| business | 仅 `business_id = 自己` |

- `GET /api/tasks/:id`：按同规则校验可读性，否则 403。
- `POST /api/tasks`：仅 `business` / `admin`。
- `PUT /api/tasks/:id`（改排期等）：仅 `admin` 或该任务所属 artist；业务不可改。
- `POST /api/artists/workload`：`GET /api/artists/workload` 返回各美工负载聚合（不含任务明细），供业务/管理员视图使用。

## API 变更

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/password` | 自助改密码 `{old_password,new_password}` |
| POST | `/api/users/:id/password` | 管理员重置 `{new_password}`，仅 admin，并失效该用户所有会话 |
| GET | `/api/artists/workload` | 各美工负载聚合 |

## 前端

- 导航栏用户名旁新增「修改密码」按钮 → 弹窗（旧密码/新密码/确认）。
- 管理员视图新增「任务总览」区块：视角（全部/按美工/按业务）+ 具体人下拉 + 状态下拉，列表复用任务卡片。
- 业务视图美工负载改用 `/api/artists/workload`。
- `DataStore` 新增 `changePassword`、`getArtistWorkloads`；`getTasks` 支持 admin 传筛选。

## 错误处理

- 旧密码错误 → 400「原密码不正确」；新密码长度 < 6 → 400。
- 越权 → 403；前端统一 `alert` 提示。

## 测试

- 三角色分别 `GET /api/tasks`，核对可见范围。
- 改密码后旧密码登录失败、新密码成功。
- 管理员重置他人密码后该用户会话失效、新密码可登录。
- 业务/管理员能拿到 workload 聚合。
