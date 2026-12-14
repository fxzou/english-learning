# AGENTS.md — English Learning（英语学习）

## 本应用是什么

从 WhatsApp 聊天记录导出真实语料，配合轻量 Web 应用做英语学习（对话、播客、句子练习）。

## 技术基线（不要换）

- 导出脚本：Python（`scripts/export_whatsapp_messages.py`，只读 `wacli` SQLite）
- Web：Node.js 轻量应用，容器端口 3010
- 内容：`public/audio/` 音频 + `*-manifest.json` 清单

## 本应用特有的红线

- **导出脚本只读**：不得写入 `wacli` 数据库
- 音频清单（`*-manifest.json`）与 `public/audio/` 下的实际文件必须一致；删音频要同时改清单，否则前端 404
- 大音频文件不要重复提交进 git，改用对象存储

## 通用红线

- 页面不得直接 `fetch`，一律经 `features/<domain>/queries.ts`（或等价的查询层）
- 权限检查必须在服务端，前端只用来决定渲染
- 表结构变更只能经 `prisma migrate`，生产只跑 `migrate deploy`
- 不提交 `.env`、`.pgdata`、`.npm-cache`、`__pycache__` 等本地产物

## 部署（唯一通道：CD）

本项目**只有一种部署方式**，不存在手工部署。

```
git tag ──► dev/deploy-from-git.sh <app> ──► 构建+推送 dev registry ──► CD 渲染契约 ──► 部署 + 健康检查
                                                                                          │
                                                       GET /tasks/<id> = succeeded ◄──────┘
                                                       （业务侧到这一步就结束）
                                                                  │
                                            用户确认 ──► dev/promote.sh ──► CD 部署生产 ──► GET /tasks/<id>
```

**部署成功与否只问 CD**，不要 SSH 上机 `docker ps` / `curl` 自查。

```bash
# ① dev（在 dev 主机 /opt/juhong-infra 下执行）
./dev/deploy-from-git.sh english                         # 自动取远端最新 tag
./dev/deploy-from-git.sh english v20261213.1 --dry-run    # 只渲染，不部署

# ② 确认结果 —— 只问 CD（业务侧的唯一权威来源）
T=$(cat ~/.config/juhong-cd/token)                       # dev 用 dev-token
curl -s -H "X-CD-Token: $T" http://192.168.0.2:8765/tasks/<task_id>
#   state=succeeded → 成功（该终态已包含部署后健康检查；抖动的会被自动回滚成 failed）
#   state=refused   → 前置校验未过，未做任何变更
#   state=failed    → 看 error；若写着「已回滚」服务已恢复原版本

# ③ 生产（dev 验证通过、且用户明确要上生产后）
./dev/promote.sh english v20261213.1                     # dev registry → 生产 registry，digest 不变
```

### 铁律

| 规则 | 原因 |
|---|---|
| 部署只走 `deploy-from-git.sh` / `promote.sh` | 它保证 clone → build → push → CD 渲染 → 部署 → 核验 全链路 |
| 禁止 `docker compose up` 起业务容器 | 绕过 CD 的端口/依赖/备份保护 |
| 禁止手工 `docker build` + `docker tag` 去部署 | 镜像 `org.opencontainers.image.revision` label 是唯一可信来源；retag 立刻被 `verify-chain.sh` 报不一致 |
| 禁止 `latest` tag、禁止裸分支名部署生产 | 无法追溯、无法回滚 |
| dev 与生产用**同一个** `jh-deploy.yml` | 两边不同 = "dev 验过"没有意义 |
| 部署后**只问 CD**：`GET /tasks/<id>` = `succeeded` | 业务侧不要上主机自查。CD 是唯一权威：自己 `docker ps`/`curl` 会看到与 CD 不一致的状态（健康检查抖动时 CD 会回滚，你看到的是回滚后的） |
| 宿主侧审计才用 `dev/verify-chain.sh` | 它核对「跑的是不是这次提交」（docker label vs GitHub tag）。**需要 docker 权限，只在 dev/生产宿主执行**，不是业务侧的确认手段 |
| **禁止 SSH/shellrs 上机做部署或确认** | 业务系统/CI 不得持有主机凭据，只有 CD token。上机 `docker ps`/`docker logs` 会看到与 CD 不一致的状态（回滚后），且绕过版本记录。只有**调试查数据**（`SELECT`/`pg_dump`，只读）才上机 |

版本号 `v<YYYYMMDD>.<n>`（例 `v20261213.1`）：一个 tag = 一次可追溯部署，镜像 tag = ref 去掉前导 `v`。

### dev 与生产只有端口和盘位不同

| 项 | 生产 | dev |
|---|---|---|
| 宿主 | 极空间 Z4Pro `192.168.0.2` | `192.168.0.30`（`devops@`，仓库在 `/opt/juhong-infra`） |
| 端口 | `3010` | `13010`（**dev = 生产 +10000**，看到 1xxxx 就是 dev） |
| 盘位根 | `/tmp/zfsv3/...` | `/opt/juhong` |
| 域名 | `https://english.juhong-hardware.com` | 无域名，`http://english.localhost:18080` |

### dev 怎么访问

dev 的业务端口**只绑 `127.0.0.1`**，本地要建端口转发才能访问。
有个统一入口网关（`jh-dev-gateway`，监听 `127.0.0.1:18080`）按 Host 头分流 7 个应用，
**所以只需要转发 1 个端口**：

| 转发方式 | 配置 |
|---|---|
| **ShellRS（首选）** | GUI 加一条：本地 `18080` → 远程 `127.0.0.1:18080` |
| 命令行 | `ssh -f -N -L 18080:127.0.0.1:18080 devops@192.168.0.30` |

然后 Chrome / Edge 打开 `http://localhost:18080`（导航页）或 `http://english.localhost:18080`。
`*.localhost` 由浏览器内置解析到本机（RFC 6761），**不用改 hosts**；Safari/Firefox 支持不一致。

**别改本地端口号**：导航页里的链接写死了 `18080`。

不用网关的话就得转发 7 个端口：`13220` pms / `13221` files / `13222` finance /
`13223` kb / `13230` molds / `13105` iam / `13010` english（再加 `19001` 才看对象存储控制台）。

### 生产数据只读

允许 `SELECT` / `pg_dump`；禁止 `UPDATE/DELETE/DROP`、禁止 restart/stop 生产容器（除非用户明确要求）。

### 共享数据层（不要自己起）

| 依赖 | 容器 | 说明 |
|---|---|---|
| PostgreSQL 17 | `juhong-postgres` | 8 个库共用，每库独立 role；生产 `127.0.0.1:5433` |
| 对象存储 | `juhong-rustfs` | S3 兼容；**网络别名 `juhong-minio` 必须保留**（客户端写死了这个名字） |
| Redis | `juhong-redis` | sub2api 专用，AOF 持久化 |

### 本项目部署参数

| 项 | 值 |
|---|---|
| app id | `english` |
| CD project | `english-prod` |
| 生产域名 | `https://english.juhong-hardware.com` |
| 生产端口 / dev 端口 | `3010` / `13010` |
| dev 入口 | `http://english.localhost:18080` |
| 契约 | `jh-deploy.yml` |
| 健康检查 | ``/` 返回 200` |
