# 生产部署与更新指南（新机器上线 / 日常运维）

本目录提供一套**单机生产部署基线**：适用于一台全新 Linux 服务器长期对外提供服务，覆盖首次部署、HTTPS、数据持久化、密钥生成、备份、版本更新、回滚与故障排查。
`deploy/local-test/` 面向本地快速验证四套前端；**本目录面向真实使用场景**，二者不要混用。

> 账号/密码管理（默认 admin 种子账号、租户编码、开通账号与找回密码）详见 [`../README.md`](../README.md) 第 1 节与本文 §4「初始账号、登录与账号开通」。
>
> 仓库策略：一次部署只选择 **一个前端**（`react` / `vue-element` / `vue-vben` / `svelte` 四选一，推荐 `react`）。
> 部署拓扑、SSE 网关、生产密钥、备份要求与 [`docs/tutorial/09-deployment.md`](../../docs/tutorial/09-deployment.md)、
> [`docs/backend_deploy.md`](../../docs/backend_deploy.md) 保持一致；本目录把它们落成可直接执行的脚本与 Compose 文件。

---

## 1. 架构与目录

```
                 Internet / 内网用户
                         │  80/443（仅暴露这两个端口）
                         ▼
                ┌────────────────┐
                │ Caddy gateway  │  HTTPS 自动证书 + 同源反代
                └───┬────────┬───┘
            /       │        │  /admin/* 与 /events*
                    ▼        ▼
          ┌──────────────┐  ┌──────────────────────┐
          │ 所选前端容器 │  │ admin-service        │
          │ nginx :8080  │  │ REST :7788 / SSE :7789│
          └──────────────┘  └───┬────────┬─────────┘
                              │        │
                    ┌─────────▼──┐ ┌───▼────────┐ ┌──────────────┐
                    │ PostgreSQL │ │  Redis     │ │ SeaweedFS    │
                    │ 数据卷     │ │ 数据卷     │ │ 对象存储卷   │
                    └────────────┘ └────────────┘ └──────────────┘
```

- 只有 `gateway`（Caddy）映射宿主机 `80/443`；PostgreSQL、Redis、SeaweedFS、后端、前端均只在 Compose 内部网络互通，不暴露宿主机端口。
- 四个前端镜像均按各端 `.env.production` 以**同源 `/admin` + `/events`** 方式构建；由 Caddy 统一转发，浏览器无跨域问题。
- Caddy 自动申请/续期 Let's Encrypt 证书，并自动带 `X-Forwarded-Proto: https`，后端据此给 refresh cookie 加 `Secure`；`/events` 使用 `flush_interval -1` 保证 SSE 不被缓冲。
- 后端配置在容器启动前由 `scripts/render-config.sh` 从 `.env` + `secrets/` 渲染到 `runtime/configs/`，再只读挂载到容器 `/app/configs`，**不使用仓库自带的开发示例密码/密钥**。
- 生产口令信封 RSA 密钥对由 `scripts/init.sh` 新生成：私钥注入后端环境变量，公钥通过前端镜像构建参数注入（四个前端 Dockerfile 已支持 `VITE_PASSWORD_RSA_PUB`）。

### 目录内容

```
deploy/production/
├── docker-compose.yml      # 生产服务编排（name: gowind-prod）
├── Caddyfile               # Caddy HTTPS + 同源反代 + SSE 配置
├── .env.example            # 环境变量说明模板（实际 .env 由 init.sh 生成）
├── .gitignore              # 忽略 .env / secrets / runtime / backups
├── README.md
└── scripts/
    ├── common.sh           # 公共函数（compose/load_env/health wait 等）
    ├── init.sh             # 新机器初始化（生成密钥/.env/渲染配置）
    ├── render-config.sh    # 渲染后端 configs 与 SeaweedFS s3.json
    ├── deploy.sh           # 首次部署 / 拉起
    ├── smoke.sh            # 冒烟检查（后端/容器/公开网关）
    ├── backup.sh           # DB + 对象存储 + 配置密钥备份
    ├── update.sh           # 标准更新流程（备份→构建→切换→检查）
    ├── rollback.sh         # 应用镜像回滚
    └── restore-db.sh       # PostgreSQL 备份恢复
```

### 网络拓扑图（Mermaid）

```mermaid
flowchart TB
    User["Internet / 内网用户"] -->|HTTPS 443| Edge["DNS + 防火墙<br/>仅开放 22 / 80 / 443"]
    Edge -->|80→443 跳转 / ACME 证书| Caddy["Caddy gateway :80/:443<br/>自动 HTTPS / 同源反代 / SSE 无缓冲"]

    subgraph Host [生产宿主机（单机基线，Docker Compose: gowind-prod）]
        subgraph Net [内部网络 app-tier（不暴露宿主机端口）]
            Caddy -->|/admin/*| API["admin-service REST :7788"]
            Caddy -->|/events* flush_interval -1| SSE["admin-service SSE :7789"]
            Caddy -->|/ 静态站点| FE["所选前端容器（四选一）<br/>nginx :8080"]
            API --> PG[("PostgreSQL(pgvector)<br/>pg-data")]
            API --> RD[("Redis AOF<br/>redis-data")]
            API --> S3[("SeaweedFS<br/>seaweedfs-data")]
            API -.->|只读挂载| CFG["runtime/configs<br/>（密钥/数据库/Redis/OSS/域名配置）"]
        end
        GW[("Caddy 证书卷<br/>caddy-data / caddy-config")]
        BK["backups/时间戳/<br/>postgres.dump + seaweedfs.tar.gz<br/>+ config-secrets.tar.gz（敏感）"]
    end

    Caddy --- GW
    PG -->|backup.sh| BK
    S3 -->|backup.sh| BK
    CFG -->|backup.sh| BK
    BK -->|异机/离线加密备份| Offsite["异机存储"]
```

### 容器编排图（Mermaid）

```mermaid
flowchart TB
    subgraph Project [Compose Project: gowind-prod]
        PG["postgres<br/>pgvector/pgvector:pg17<br/>healthcheck"]
        RD["redis<br/>redis:7-alpine AOF<br/>healthcheck"]
        S3["minio (SeaweedFS)<br/>chrislusf/seaweedfs:4.51"]
        API["admin-service<br/>${IMAGE_PREFIX}-admin:${IMAGE_TAG}<br/>挂载 runtime/configs:ro<br/>healthcheck /admin/v1/captcha"]
        subgraph Fronts [前端 profiles（按 .env FRONTEND 选择）]
            FR["react"]
            FVE["vue-element"]
            FVB["vue-vben"]
            FS["svelte"]
        end
        GW["gateway<br/>caddy:2-alpine :80/:443<br/>挂载 Caddyfile:ro"]
        Vol[("Volumes<br/>pg-data / redis-data / seaweedfs-data<br/>caddy-data / caddy-config")]
    end

    API -. depends_on healthy .-> PG
    API -. depends_on healthy .-> RD
    API -. depends_on started .-> S3
    GW -. depends_on healthy .-> API
    GW -->|FRONTEND_HOST=${FRONTEND}:8080| Fronts
    PG --- Vol
    RD --- Vol
    S3 --- Vol
    GW --- Vol
    API --- CFG["runtime/configs<br/>render-config.sh"]
    S3 --- S3J["runtime/seaweedfs/s3.json<br/>render-config.sh"]
```

### 更新与回滚流程（Mermaid）

```mermaid
flowchart TD
    A["git checkout 新版本 tag<br/>（或 CI 推送新镜像 tag）"] --> B["./scripts/update.sh --tag vX.Y.Z<br/>[--pull]"]
    B --> C["1. backup.sh<br/>PostgreSQL + SeaweedFS + 配置密钥"]
    C --> D["2. 记录旧 IMAGE_TAG<br/>runtime/previous-image-tag"]
    D --> E["3. 构建/拉取新镜像<br/>旧容器继续对外服务"]
    E --> F["4. 更新 .env IMAGE_TAG + render-config<br/>up -d 重建变化容器<br/>（后端自动执行 DB 迁移）"]
    F --> G["5. wait_for_stack + smoke.sh"]
    G -->|通过| H["观察日志 / 业务验收<br/>记录 runtime/versions/updates.log"]
    G -->|失败| I["./scripts/rollback.sh --yes<br/>应用镜像回滚"]
    I --> J{"新版本是否已执行<br/>不兼容 DB 迁移？"}
    J -->|否| K["等待恢复服务并复查"]
    J -->|是| L["./scripts/restore-db.sh<br/>backups/.../postgres.dump --yes"]
```

---

## 2. 新机器前置规划

### 2.1 机器规格建议

| 项 | 最低（小规模试用） | 推荐（正式使用） |
|---|---|---|
| CPU / 内存 | 2 vCPU / 4 GB | 4 vCPU / 8 GB 或以上 |
| 磁盘 | 40 GB SSD | 80 GB+ SSD（镜像、PostgreSQL、SeaweedFS、备份） |
| 系统 | Ubuntu 22.04/24.04、Debian 12 等主流 Linux（x86_64） | 同左 |
| 时区 | `Asia/Shanghai`（后端时间/定时任务按进程本地时区） | 同左 |
| 出站端口 | 80/443（ACME 证书）、镜像源/包源 | 同左 |
| 入站端口 | 22、80、443（其余全部关闭） | 同左 |

> 对象存储上传单文件上限 50 MiB；若业务文件量大，需额外评估磁盘扩容与对象存储独立部署。
> 若使用 ARM64/Apple Silicon 宿主机：后端 Dockerfile 编译固定 `GOARCH=amd64`，请设置 `DOCKER_DEFAULT_PLATFORM=linux/amd64`（性能较慢）或使用 x86_64 机器。
> 本方案为单机部署（存在单点）；高可用/多实例演进见文末 §11。

### 2.2 域名与网络

1. 准备一个域名，例如 `admin.example.com`，添加 DNS **A 记录**指向服务器公网 IP（如使用 IPv6 可加 AAAA）。
2. 云厂商安全组 / 防火墙放行入站 `80`、`443`（Caddy 的 HTTP→HTTPS 跳转与 ACME HTTP-01 校验需要 80），以及运维 SSH 端口。
3. 确认服务器 `80/443` 未被 nginx/apache 等其他程序占用：
   ```bash
   ss -ltnp | grep -E ':(80|443)\b' || echo "ports free"
   ```
4. 确认 DNS 生效后再执行初始化/首次部署（ACME 签发证书依赖公网解析）：
   ```bash
   getent hosts admin.example.com
   ```

### 2.3 安装 Docker 与基础工具（Ubuntu/Debian 示例）

```bash
# 1) 基础工具
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg openssl git

# 2) Docker 官方安装（或使用云厂商/Docker 文档方式）
curl -fsSL https://get.docker.com | sudo sh
sudo systemctl enable --now docker

# 3) 确认 Docker Compose v2 可用
docker compose version

# 4) 时区（后端挂钟输出与定时任务依赖）
sudo timedatectl set-timezone Asia/Shanghai

# 5) 防火墙：仅开放 22/80/443（以 ufw 为例，按实际 SSH 端口调整）
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

建议使用独立部署用户并配置 SSH 公钥登录，禁止密码登录；部署目录建议放在 `/opt/go-wind-admin`（或任意有足够磁盘的路径）。

### 2.4 获取代码

```bash
sudo mkdir -p /opt/go-wind-admin
sudo chown "$USER":"$USER" /opt/go-wind-admin
git clone git@github.com:kuanghl/go-wind-admin.git /opt/go-wind-admin
cd /opt/go-wind-admin
git checkout master        # 生产建议使用 release tag，例如 v0.x.x
```

> 生产机不要执行 `git pull` 直接跑 `master` 的不确定中间态；更新遵循 §7 的“拉取指定 tag/版本 → 更新脚本”流程。

---

## 3. 初始化（生成密钥与生产配置）

在 `deploy/production/` 下执行：

```bash
cd deploy/production
./scripts/init.sh \
  --hostname admin.example.com \
  --email ops@example.com \
  --frontend react
```

参数说明：

- `--hostname`：对外域名（如 `admin.example.com`）；Caddy 会自动为该域名申请 HTTPS 证书。
- `--email`：ACME 账户邮箱（证书到期提醒/账户恢复）。
- `--frontend`：四选一，`react`（推荐） / `vue-element` / `vue-vben` / `svelte`。
- `--http`：仅用于内网无域名或被外层 HTTPS 负载均衡终止的场景，会生成 `SITE_ADDRESS=:80` 与 `http://...`（此时可配合 `--hostname 192.168.1.10`）。

`init.sh` 会完成：

1. 生成 `secrets/jwt_private.pem`、`secrets/jwt_public.pem`（JWT RS256 新密钥对，不再使用仓库示例密钥）；
2. 生成 `secrets/password_private.pem`、`secrets/password_public.pem`（登录口令 RSA 信封密钥对，前后端自动配对）；
3. 生成 `GOWIND_CRYPTO_KEY`（敏感字段 AES-GCM 加密 + 公开文件 URL HMAC 签名密钥）；
4. 生成 PostgreSQL / Redis / SeaweedFS 随机强密码与 `.env`（权限 `600`）；
5. 调用 `render-config.sh` 生成：
   - `runtime/configs/{data,server,auth,oss,client,logger}.yaml`
   - `runtime/seaweedfs/s3.json`
   - CORS 仅允许 `PUBLIC_URL`，Swagger/pprof 保持关闭。

生成物全部在 `.gitignore` 中，**不得提交 Git**；请把 `.env`、`secrets/` 作为最高敏感配置做离线加密备份（丢失 JWT 私钥/加密密钥会影响存量数据解密或会话）。

初始化后应先检查 `.env`：

```bash
grep -E '^(SITE_ADDRESS|PUBLIC_URL|ACME_EMAIL|FRONTEND|IMAGE_TAG|WITH_PRINT_BROWSER)=' .env
```

**常见可选项提前确认：**

- `WITH_PRINT_BROWSER=1`：需要「打印模板 → 服务端 PDF」时设置（镜像会增加约 400MB 的 Chromium 与中文字体，构建耗时增加）；不设置默认为 0。
- 需要 SSO：填写 `SSO_OIDC_*` 环境变量（重启后端生效；回调地址 `SSO_OIDC_REDIRECT_URL` 指向前端 `/auth/sso/callback`）。
- 需要脚本 HTTP 出站/通知 webhook 等按需补充 `SCRIPT_HTTP_ALLOWED_DOMAINS`、`NOTIFICATION_WEBHOOK_ALLOW_PRIVATE`（生产保持 0）。
- 外部对象存储：如不用内置 SeaweedFS，可额外设置 `S3_ENDPOINT` / `S3_UPLOAD_HOST` / `S3_DOWNLOAD_HOST` 后执行 `./scripts/render-config.sh`。

> 修改 **口令信封密钥对** 会要求前端重新构建匹配的公钥：若轮换，请同时更新 `.env` 的 `PASSWORD_RSA_PRIVATE_KEY` 与 `VITE_PASSWORD_RSA_PUB`，并在下次 `deploy.sh`/`update.sh` 重新构建前端镜像。

---

## 4. 首次部署

```bash
cd /opt/go-wind-admin/deploy/production
./scripts/deploy.sh
```

`deploy.sh` 的执行顺序：

1. `render-config.sh` 重新渲染生产配置；
2. `docker compose build admin-service <FRONTEND>` 构建后端与所选前端镜像（首次需拉取基础镜像并在容器内 `pnpm install`，耗时较长；后端镜像构建会下载 Go 模块）；
3. `docker compose --profile <FRONTEND> up -d --remove-orphans` 启动 PostgreSQL、Redis、SeaweedFS、后端、所选前端、Caddy；
4. `wait_for_stack` 等待 `admin-service` 健康检查通过（健康接口 `/admin/v1/captcha`）且前端与 gateway 运行；
5. 执行 `smoke.sh` 冒烟：后端接口、前端容器、经 Caddy 的 `${PUBLIC_URL}` 首页与 `${PUBLIC_URL}/admin/v1/captcha`。

### 首次部署后验收清单

- [ ] `docker compose ps`：`postgres` / `redis` / `admin-service` 均为 healthy，`minio`、`<前端>`、`gateway` 为 running；
- [ ] 浏览器访问 `PUBLIC_URL` 正常显示登录页，HTTPS 证书有效（F12 无混合内容/证书错误）；
- [ ] 使用 `admin / Abcd@1234` 登录成功 → **立即在个人中心修改管理员密码**；
- [ ] 创建/编辑一条基础数据（如职位/字典），刷新后持久化正常；
- [ ] 上传一个小文件（文件管理）验证 SeaweedFS 正常；
- [ ] 如启用服务端 PDF：在打印模板页验证 `RenderPdf` 成功（需要 `WITH_PRINT_BROWSER=1` 重新构建）；
- [ ] SSE 验证：保持页面登录，检查 Network 中 `/events?stream=...` 保持长连接、无缓冲断流；
- [ ] 配置并执行一次 `./scripts/backup.sh`，将备份复制到离线/异机位置（验证备份可读）。

### 初始账号、登录与账号开通（重要）

**首次启动空数据库时，后端自动播种唯一平台管理员账号（本地测试与生产部署完全一致）：**

| 项 | 值 | 说明 |
|---|---|---|
| 用户名 | `admin` | 登录表单“用户名”填它 |
| 密码 | `Abcd@1234` | `pkg/constants/default_data.go` 的 `DefaultUserPassword`；仅空库首启播种时生效 |
| 邮箱 | `admin@gmail.com` | 种子占位值，未做真实邮箱绑定，不能收邮件 |
| 手机号 | **无（空）** | 种子没有设置 mobile，不能用手机号登录 |
| 租户编码 | **留空** | 平台管理员属于平台租户（tenant 0）；租户编码非空会按租户范围查询登录 |

登录方式：打开 `${PUBLIC_URL}` → 用户名填 `admin`、密码 `Abcd@1234`、租户编码留空 → 登录。
后端登录标识符支持“用户名 / 邮箱 / 手机号”智能解析，但默认管理员只有 `admin`（以及占位邮箱 `admin@gmail.com` 可经用户表反查）可用，**没有默认手机号**。

**生产环境注意：**

- `deploy/production/scripts/init.sh` 只生成基础设施密码、JWT/口令信封 RSA 密钥和应用加密密钥，**不会修改种子 admin 密码**；因此生产首次登录同样是 `admin / Abcd@1234`。
- 首次登录后必须立即到“个人中心 → 修改密码”改掉默认密码；该账号是平台超级管理员，能管理租户、套餐、全部用户与系统配置。
- 个人资料基础表单只允许改 `realname/nickname/telephone/region/address/description` 等字段；**`email` / `mobile` 必须走“账号绑定”（BindContact → 发送验证码 → VerifyContact）流程修改**，不会因普通资料保存而更新。
- 默认 `admin@gmail.com` **不是验证邮箱**，且种子只创建了 USERNAME 凭证、没有 EMAIL/PHONE 凭证：因此“忘记密码”对默认 admin 不会真正发码。要启用找回密码，必须：
  1. 先在通知管理中配置启用的邮件渠道（SMTP）或短信渠道；
  2. 登录后到个人中心完成邮箱/手机号绑定（写入 EMAIL/PHONE 凭证并同步 `sys_users`）；
  3. 之后才能用绑定邮箱/手机号走“忘记密码”重置。
- 目前 **Svelte 端个人中心暂未提供账号绑定界面**（React / vue-element / vue-vben 端有账号绑定页）；若生产选择 `FRONTEND=svelte`，在补齐该页面前请使用 React/Vue 端完成绑定，或通过管理员在用户管理中维护账号。这一差异已记录，避免误以为资料页的 email/mobile 输入会生效。

**没有自助注册（有意设计）：**

- 后端注册入口 `RegisterUser` 已整体移除，登录接口只有 `Login / ForgotPassword / ResetPasswordByCode / RefreshToken / GenerateCaptcha / VerifyCaptcha` 等，不存在 `/register` 或自助注册页面。
- 账号一律由管理员创建：
  1. **平台管理员**（`admin`，租户编码留空登录）→“租户管理 → 租户列表 → 新建”：
     填写租户编码（如 `acme`）、租户名称与管理员用户名/手机号/邮箱/初始密码；提交后后端在同一事务中创建租户、复制租户管理员角色模板、创建租户管理员用户并写 USERNAME 登录凭证。
  2. **租户管理员**登录时必须在“租户编码”填该租户的 `code`（不是名称或 ID），再用创建时填写的用户名/邮箱/手机号 + 初始密码登录；租户用户同理必须带租户编码。
  3. 平台管理员或租户管理员再在“组织人员 → 用户管理”创建普通用户并分配角色；**创建用户时如果密码留空，后端会回落到默认密码 `Abcd@1234`**，生产务必显式设置符合复杂度策略（≥8 位且至少 3 类字符）的强密码。
- 可选 SSO：配置 `SSO_OIDC_*` 环境变量后登录页出现“使用企业账号登录”，可按 `SSO_AUTO_CREATE` 决定首次登录是否自动建用户；这是企业联邦登录，不是开放注册。

**验证码与锁定：**

- 同一 IP+用户名失败达到 1 次后，下一次登录触发图形验证码；达到 5 次锁定一段时间。
- 验证码答案在 Redis `gowind:captcha:<captchaId>`；自动化可读取（生产应急可清理登录失败计数键 `gowind:login:fail:*`，不要清业务数据）。

### 首次登录与验证码

- 默认账号：`admin / Abcd@1234`；**上线后必须立即修改**。
- 连续登录失败触发验证码，答案是 Redis key `gowind:captcha:<captchaId>`；可用：
  ```bash
  docker compose -f docker-compose.yml exec redis redis-cli --no-auth-warning -a "$(grep '^REDIS_PASSWORD=' .env | cut -d= -f2-)" KEYS 'gowind:captcha:*'
  ```
- 如果误把管理员锁住，可在维护窗口清除失败计数（Redis 允许清空）或按部署文档重置密码，不要直接改库。

---

## 5. 日常运维

### 5.1 状态与日志

```bash
cd /opt/go-wind-admin/deploy/production
docker compose -f docker-compose.yml ps
docker compose -f docker-compose.yml logs -f --tail=200 admin-service
docker compose -f docker-compose.yml logs -f --tail=200 gateway
docker compose -f docker-compose.yml logs -f --tail=100 react   # 替换为所选 FRONTEND
./scripts/smoke.sh
```

Compose 已为所有服务配置 json-file 日志轮转（单文件 10MB × 3）。系统级磁盘/CPU 建议接入云监控或 node_exporter。

### 5.2 备份（必须配置定时任务）

手工备份：

```bash
./scripts/backup.sh
```

产物在 `backups/<UTC时间戳>/`（`BACKUP_DIR` 可改）：

- `postgres.dump`：`pg_dump -Fc` 自定义格式（含租户/用户/权限/业务数据/审计等全库）；
- `seaweedfs.tar.gz`：SeaweedFS 数据卷归档（上传文件、富文本图片、BI 缩略图等对象）；
- `config-secrets.tar.gz`：`.env`、`secrets/`、`runtime/configs/`、`s3.json`（**包含全部密钥，必须离线加密保存**）；
- `SHA256SUMS`：校验和。

自动备份建议（每日 02:30，保留策略由 `BACKUP_KEEP_DAYS` 控制）：

```bash
crontab -e
# 添加（路径按实际部署目录调整）
30 2 * * * cd /opt/go-wind-admin/deploy/production && ./scripts/backup.sh >> backups/backup.log 2>&1
```

- 至少每周把 `backups/` 同步到异机/对象存储（使用加密或受控网络）；备份文件含密钥，请限制目录权限并加密离线副本。
- **每季度做一次恢复演练**（见 §8）。

### 5.3 证书与域名

- Caddy 自动续期证书并保存在 `caddy-data` 卷；无需手工 certbot。
- 更换域名：修改 `.env` 的 `SITE_ADDRESS`、`PUBLIC_URL`（如启用 SSO 同步修改 `SSO_OIDC_REDIRECT_URL`），执行 `./scripts/render-config.sh` 后：
  ```bash
  docker compose -f docker-compose.yml --profile "$(grep '^FRONTEND=' .env | cut -d= -f2-)" up -d --force-recreate gateway admin-service
  ```
- 防火墙/安全组需保持 80/443 对公网可达，否则证书续期失败。

### 5.4 密钥与配置变更

- 修改 `.env` 后执行 `./scripts/render-config.sh`，再按需重建受影响服务（改后端配置需重启/重建 `admin-service`；改 `FRONTEND/SITE_ADDRESS` 需重建 `gateway`）。
- `GOWIND_CRYPTO_KEY` 轮换会导致**存量 `enc:` 加密字段无法解密、公开文件 URL 全部失效**，非必要不要更换；如必须轮换，先评估并同步迁移数据。
- JWT 密钥轮换会使所有在线用户 access/refresh token 失效（需要重新登录），可在安全事件处置时使用：轮换 `secrets/jwt_*.pem` 后执行 `render-config.sh` 并重启 `admin-service`。

---

## 6. 版本更新标准流程（重点）

> 原则：**先备份、后构建、再切换、失败可回滚**。应用更新期间后端重启约有数秒到十余秒中断（单机 Compose 的正常窗口），请安排在低峰期并提前通知用户。

### 6.1 更新前检查

1. 阅读新版本的变更说明/迁移注意（尤其涉及数据库 schema、`proto`/配置项、`GOWIND_CRYPTO_KEY` 等）；
2. 预留维护窗口，确认当前 `docker compose ps` 全部正常、磁盘剩余空间充足（建议 ≥ 5GB）；
3. 确认无正在进行的耗时导出/大批量任务，或提前告知业务方；
4. 记录当前版本：
   ```bash
   cd /opt/go-wind-admin/deploy/production
   grep '^IMAGE_TAG=' .env
   ```

### 6.2 获取新代码（或新镜像）

**方式 A：服务器源码构建（默认）**

```bash
cd /opt/go-wind-admin
git fetch --all --tags
git checkout <新版本 tag 或 commit>
cd deploy/production
```

**方式 B：CI 构建镜像 + 服务器拉取（推荐规模化后使用）**

在 CI/构建机按版本标签构建并推送镜像到镜像仓库（若私有仓库先 `docker login`）：

```bash
# 示例：IMAGE_PREFIX=registry.example.com/your-namespace/gowind，IMAGE_TAG=v1.2.3
docker build -t "$IMAGE_PREFIX-admin:$IMAGE_TAG" -f backend/Dockerfile backend
docker build -t "$IMAGE_PREFIX-react:$IMAGE_TAG" --build-arg VITE_PASSWORD_RSA_PUB="<公钥>" -f frontend/admin/react/scripts/deploy/Dockerfile frontend/admin/react
docker push "$IMAGE_PREFIX-admin:$IMAGE_TAG"
docker push "$IMAGE_PREFIX-react:$IMAGE_TAG"
```

服务器上更新 `deploy/production/docker-compose.yml`/`Caddyfile`（如随版本有变更）后执行：

```bash
./scripts/update.sh --tag v1.2.3 --pull
```

（`--pull` 只拉镜像不构建；需先在 `.env` 设置相同的 `VITE_PASSWORD_RSA_PUB` 与 `IMAGE_PREFIX`。）

### 6.3 执行更新（自动脚本）

```bash
cd /opt/go-wind-admin/deploy/production
./scripts/update.sh --tag v1.2.3
```

`update.sh` 固定执行 5 步：

1. **自动备份**：调用 `backup.sh`（PostgreSQL + SeaweedFS + 配置密钥），备份失败则直接中止；
2. **保存回滚点**：把旧 `IMAGE_TAG` 写入 `runtime/previous-image-tag`；
3. **准备新镜像**：用新标签构建（或 `--pull` 拉取）后端 + 所选前端；**此时旧容器仍在提供服务**；
4. **切换并渲染配置**：更新 `.env` 的 `IMAGE_TAG`、重渲染配置、`up -d` 重建变化容器（后端启动时自动执行数据库迁移，**关注启动日志**）；
5. **健康 + 冒烟**：等待健康检查通过并执行 `smoke.sh`；成功后记录到 `runtime/versions/updates.log`。

### 6.4 更新后验证

- [ ] `docker compose ps` 全部 healthy/running；
- [ ] `docker compose logs --tail=200 admin-service` 无迁移失败/重复启动/密钥告警；
- [ ] 浏览器访问前端，完成一次登录、列表查询、写操作；
- [ ] 关键业务回归（审批/BI/打印/AI 等按版本变更范围）；
- [ ] 观察 10–30 分钟错误日志；确认无误后，旧镜像可稍后清理（验证前**不要**删除，回滚要用）。

### 6.5 回滚

**应用镜像回滚（未发生不兼容 DB 迁移时）：**

```bash
cd /opt/go-wind-admin/deploy/production
./scripts/rollback.sh            # 使用 runtime/previous-image-tag 记录的上一标签
# 或指定标签：
./scripts/rollback.sh <旧IMAGE_TAG> --yes
```

脚本会校验本地旧镜像存在、切回 `.env` 的 `IMAGE_TAG`、重渲染配置、`up -d --no-build`、健康检查与冒烟。
若需要同时回到旧代码的 `docker-compose.yml`/`Caddyfile`，请先 `git checkout <旧tag>` 再执行回滚。

**数据库不兼容时（回滚不够，需要数据恢复）：**

```bash
# 找到更新前那份备份（update.sh 第 1 步生成）
ls -1 backups/
./scripts/restore-db.sh backups/<更新前时间戳>/postgres.dump --yes
```

`restore-db.sh` 会先停 `gateway/admin-service`，执行 `pg_restore --clean --if-exists`，然后拉起服务并冒烟；恢复前请确认备份时间点与影响范围（备份之后的业务写入会被覆盖，需要业务补录）。

### 6.6 常见更新错误与处置

| 现象 | 处理 |
|---|---|
| 构建阶段失败 | 旧版本仍在运行，`.env` 未被修改；修复代码/网络后重试 `update.sh` |
| 后端启动迁移失败 | 查看 `admin-service` 日志；不要继续升级；按需回滚镜像并恢复备份 |
| 冒烟失败（旧镜像仍可回滚） | `./scripts/rollback.sh --yes`，再排查日志；若迁移已改动库且旧版本不兼容，走 `restore-db.sh` |
| 磁盘满 | 清理旧备份/无用镜像（`docker image prune` 前确认保留旧标签用于回滚），扩容后重试 |

---

## 7. 切换前端 / 多前端测试

一次部署只跑一个前端。若要更换（例如 `react` → `svelte`）：

1. 编辑 `.env`：`FRONTEND=svelte`（若使用旧版口令公钥构建，确认 `VITE_PASSWORD_RSA_PUB` 与后端匹配）；
2. 执行：
   ```bash
   ./scripts/deploy.sh   # 会自动构建并启动新前端、清理旧编排孤儿容器
   ```
3. 旧前端镜像保留在本地，后续可随时切回；验证后按需清理无用镜像。
4. 如需临时同时验证多个前端用于对比，请使用 `deploy/local-test/`，不要在生产机上并行暴露未测试前端。

---

## 8. 备份恢复演练（必须定期做）

在非生产环境（或新机器）验证：

1. 拷贝一份 `backups/<时间戳>/config-secrets.tar.gz` 解压出 `.env`、`secrets/`、`runtime/configs/`，放回部署目录（保证权限 `600`）；
2. 启动空栈（`docker compose --profile ... up -d postgres redis minio admin-service`，不要先导入业务数据）；
3. 执行 `./scripts/restore-db.sh backups/<时间戳>/postgres.dump --yes`；
4. 恢复 SeaweedFS：把 `seaweedfs.tar.gz` 解压回对应数据卷（可临时容器解压到 `gowind-prod_seaweedfs-data`），重启 `minio`；
5. 验证登录、菜单/权限、文件下载、关键业务数据行数；
6. 记录演练时间、备份来源、恢复结论与耗时。

> 没验证过的备份等于没有备份；演练不要直接覆盖生产活库（生产灾难恢复必须二次确认）。

灾难恢复场景（服务器损坏重建）：

1. 新机器完成 §2–§3（可复用原备份中的 `.env`/`secrets/`/`runtime/configs/`，保持域名/密钥一致）；
2. 还原代码到原版本 tag 并执行 `./scripts/deploy.sh --no-build`（如镜像已丢失则先 `deploy.sh` 构建）；
3. 用最新 `postgres.dump` 执行 `restore-db.sh`，还原 SeaweedFS 数据卷；
4. 验证后恢复 DNS（如更换了公网 IP，更新 A 记录等待生效）。

---

## 9. 安全清单（上线前逐项核对）

- [ ] 仅 Caddy 暴露 80/443，PostgreSQL/Redis/SeaweedFS/admin-service 未映射宿主机端口；
- [ ] `.env`、`secrets/` 权限受控（`600`/`700`），未进入 Git；主机仅授权运维账号访问；
- [ ] 已由 `init.sh` 替换仓库开发示例 JWT 密钥与口令信封密钥；启动日志无“开发密钥/未设置 GOWIND_CRYPTO_KEY”告警；
- [ ] 管理员已修改初始密码 `Abcd@1234`；按需启用 MFA、调整登录策略与密码策略；
- [ ] HTTPS 正常；HTTP 自动 301 到 HTTPS；证书自动续期正常；
- [ ] PostgreSQL/Redis/SeaweedFS 密码为随机强口令，非仓库默认 `*Abcd123456`；
- [ ] 备份定时任务已挂载，且完成一次异机备份与恢复演练；
- [ ] `NOTIFICATION_WEBHOOK_ALLOW_PRIVATE=0`，`SCRIPT_HTTP_ALLOWED_DOMAINS` 按实际最小化配置；
- [ ] `AUDIT_RETENTION_DAYS` 符合合规要求（默认 180 天）；
- [ ] 如需更细授权引擎，按 `docs/tutorial/09-deployment.md` 将 `authz.type` 从 `noop` 切换并配置策略（当前渲染模板默认 `noop`）；启用 AI 时确认 `GOWIND_CRYPTO_KEY` 已设置并在管理页配置 Provider 与套餐模块白名单；
- [ ] 服务器 SSH 仅密钥登录、禁用 root 密码登录，系统安全更新计划已安排。

---

## 10. 故障排查速查

| 现象 | 排查命令 / 原因 |
|---|---|
| `deploy.sh` 构建很慢 | 首次拉基础镜像 + 容器内 pnpm install；确认磁盘与网络；可拆分执行 `docker compose --profile "$FRONTEND" build admin-service` 与 `... build "$FRONTEND"` |
| 443 证书签发失败 | DNS 未指向本机/80、443 未放行/被占用；查看 `docker compose logs gateway`；确认 `ACME_EMAIL` 与域名 |
| 页面 502 / API 502 | `docker compose ps` 看 `admin-service` 是否 healthy、所选前端是否运行；`docker compose logs gateway`；若重建过后端出现 502，尝试重启 gateway/frontend 让其重新解析上游 |
| 登录提示“解密凭证失败/口令错误” | 确认 `.env` 的 `PASSWORD_RSA_PRIVATE_KEY` 与前端构建时 `VITE_PASSWORD_RSA_PUB` 是同一对（更换密钥/前端后须重新构建前端镜像） |
| 登录提示 `请先完成验证码校验` | 连续失败触发；从 Redis 读取验证码或等待策略窗口/清除失败计数；见 §4 |
| SSE 延迟/断流 | 必须经 Caddy `/events`（已配置 `flush_interval -1`）；检查是否有外层代理缓冲；本部署不要绕过 gateway 直接暴露 7789 |
| 备份报错 postgres 未运行 | 先启动栈；`backup.sh` 只备份运行中的数据库 |
| 恢复后提示 schema/数据异常 | 确认备份与代码版本匹配；恢复脚本只做数据库层覆盖，不处理 SeaweedFS 文件；必要时重做恢复演练 |
| 启动日志警告 `authz.type=noop` / pgvector | `authz` 按需升级；pgvector 镜像已内置 `pgvector/pgvector:pg17`，若仍提示请确认未替换 postgres 镜像 |
| 磁盘被日志/镜像占满 | Compose 已限制 json-file 日志；执行 `docker image ls` / `docker system df` 清理旧镜像（保留回滚标签）与旧备份；检查 `backups/` |

---

## 11. 限制与演进建议（何时升级部署形态）

当前方案是**单机单副本**基线：简单、可运维、满足多数中小规模后台；但存在单机故障单点，更新时后端有短暂不可用窗口。达到以下任一情况时建议演进：

- 业务要求高可用/零停机：将 PostgreSQL 迁到托管/主备实例，Redis 迁到外部主从，SeaweedFS 独立集群或托管 S3；`admin-service` 多副本放到负载均衡后（SSE 需支持共享流或按用户粘性/Redis pubsub，参考 `docs/sse_architecture.md`），Caddy 换成 LB 或保持边缘反代；
- 前端持续发布且不想在服务器构建：使用 CI 构建镜像推镜像仓库，服务器只 `update.sh --tag ... --pull`（§6.2 方式 B），并配合 GitHub Actions 自动构建；
- 多环境（测试/预发/生产）：每个环境独立目录与独立 `.env`/密钥/数据库，使用不同 `name` 或独立主机；禁止共用生产数据库与 `GOWIND_CRYPTO_KEY`；
- 需要对象存储独立备份/生命周期：将 `S3_ENDPOINT`/`S3_UPLOAD_HOST`/`S3_DOWNLOAD_HOST` 指向外部 S3，启用服务端加密与桶级备份策略。

---

## 12. 常用命令速查

```bash
cd deploy/production

# 初始化（仅一次）
./scripts/init.sh --hostname admin.example.com --email ops@example.com --frontend react

# 首次部署 / 重新拉起
./scripts/deploy.sh
./scripts/deploy.sh --pull          # 使用 CI 推送到仓库的镜像
./scripts/deploy.sh --no-build      # 仅重渲染配置并启动现有镜像

# 冒烟
./scripts/smoke.sh

# 更新（自动备份 + 构建 + 切换 + 冒烟）
./scripts/update.sh --tag v1.2.3
./scripts/update.sh --tag v1.2.3 --pull

# 手工备份 / 恢复
./scripts/backup.sh
./scripts/restore-db.sh backups/<时间戳>/postgres.dump --yes

# 回滚应用镜像
./scripts/rollback.sh --yes

# 日志与状态
docker compose -f docker-compose.yml ps
docker compose -f docker-compose.yml logs -f --tail=200 admin-service
docker compose -f docker-compose.yml --profile "$(grep '^FRONTEND=' .env | cut -d= -f2-)" logs -f --tail=200 gateway

# 停止（保留数据与证书卷）
docker compose -f docker-compose.yml --profile "$(grep '^FRONTEND=' .env | cut -d= -f2-)" down
```
