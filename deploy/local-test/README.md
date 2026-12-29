# 本地 Docker Compose 部署与测试指南

> 本地快速验证/对比四套前端用本目录；正式新机器上线、HTTPS、备份、更新与回滚请使用 [`../production/README.md`](../production/README.md)。账号/密码管理、默认种子账号与完整部署总览见 [`../README.md`](../README.md)。

本目录用于在**单机上分别构建/测试 1 个后端与 4 个前端**（react / vue-element / vue-vben / svelte）。
不需要同时启动四个前端：每个前端是一个独立的 Compose `profile`，按需启动即可；基础设施与后端服务在没有指定 profile 时自动启动。

```
deploy/local-test/
├── docker-compose.yml       # 后端 + 中间件 + 四个前端（profiles）
├── nginx/frontend.conf      # 四个前端共用的 nginx 配置（静态站点 + /admin + /events 代理）
├── .env.example             # 端口/构建参数示例，复制为 .env 后按需覆盖
├── smoke.sh                 # 冒烟检查脚本（后端或单个前端 + 代理）
└── README.md
```

## 1. 拓扑与端口

Compose 内部服务名与后端配置文件中的主机名保持一致：

- `postgres`：后端 `data.yaml` 连接 `postgres:5432`
- `redis`：后端 `data.yaml` / `server.yaml` 连接 `redis:6379`
- `minio`（SeaweedFS）：后端 `oss.yaml` 连接 `minio:9000`
- `admin-service`：HTTP `:7788`，SSE `:7789`

四个前端镜像由各端现有 `scripts/deploy/Dockerfile` 构建（静态产物放在 `/usr/share/nginx/html`，容器内 nginx 监听 `8080`）。
本目录额外将 `nginx/frontend.conf` 只读挂载到 `/etc/nginx/nginx.conf`，在原静态站点基础上增加：

- `/admin/` → `http://admin-service:7788`（同源代理，浏览器无跨域；移除 `Origin` 避免触发后端 CORS 白名单）
- `/events` → `http://admin-service:7789`（SSE 长连接，关闭代理缓冲与缓存、关闭 gzip、超时 24h）
- 其余路径走 SPA 静态资源与 `index.html` fallback

各前端 `.env.production` 已按同源 `/admin` 与 `/events` 构建，无需额外传构建参数。

### 默认宿主机端口

| 服务 | 宿主机地址 | 说明 |
|---|---|---|
| `admin-service` HTTP | http://localhost:7788 | 后端 REST API |
| `admin-service` SSE | http://localhost:7789/events | 后端 SSE 网关 |
| `react` | http://localhost:8011 | profile: `react` |
| `vue-element` | http://localhost:8012 | profile: `vue-element` |
| `vue-vben` | http://localhost:8010 | profile: `vue-vben` |
| `svelte` | http://localhost:8013 | profile: `svelte` |
| `postgres` | 127.0.0.1:15432 | 容器内 5432，仅本机调试 |
| `redis` | 127.0.0.1:16379 | 容器内 6379，仅本机调试 |
| SeaweedFS S3 / Master | 127.0.0.1:19000 / 19333 | 容器内 9000 / 9333 |

如需改端口，复制 `.env.example` 为 `.env` 修改即可；前端容器内部仍通过 Docker 网络访问 `admin-service:7788/7789`，不受宿主机端口影响。

### 网络拓扑图（Mermaid）

```mermaid
flowchart LR
    Browser["浏览器"]

    subgraph Host [宿主机端口]
        H_R["react :8011"]
        H_VE["vue-element :8012"]
        H_VB["vue-vben :8010"]
        H_S["svelte :8013"]
        H_API["admin-service REST :7788"]
        H_SSE["admin-service SSE :7789"]
        H_PG["PostgreSQL :15432"]
        H_RD["Redis :16379"]
        H_S3["SeaweedFS :19000 / :19333"]
    end

    subgraph Compose [Docker Compose: gowind-local-test / app-tier]
        subgraph Prof [按 profile 启停的前端容器（nginx :8080）]
            R["react<br/>静态 + /admin + /events"]
            VE["vue-element<br/>静态 + /admin + /events"]
            VB["vue-vben<br/>静态 + /admin + /events"]
            S["svelte<br/>静态 + /admin + /events"]
        end
        API["admin-service<br/>REST :7788 / SSE :7789"]
        PG[("PostgreSQL<br/>pg-data")]
        RD[("Redis<br/>redis-data")]
        S3[("SeaweedFS<br/>seaweedfs-data")]
    end

    Browser --> H_R --> R
    Browser --> H_VE --> VE
    Browser --> H_VB --> VB
    Browser --> H_S --> S
    R -->|/admin/* + /events| API
    VE -->|/admin/* + /events| API
    VB -->|/admin/* + /events| API
    S -->|/admin/* + /events| API
    API --> PG
    API --> RD
    API --> S3
    H_API -.-> API
    H_SSE -.-> API
    H_PG -.-> PG
    H_RD -.-> RD
    H_S3 -.-> S3
```

### 容器编排图（Mermaid）

```mermaid
flowchart TB
    subgraph Project [Compose Project: gowind-local-test]
        PG["postgres<br/>postgres:17-alpine"]
        RD["redis<br/>redis:7-alpine"]
        S3["minio (SeaweedFS)<br/>chrislusf/seaweedfs:4.51"]
        API["admin-service<br/>build ../../backend/Dockerfile"]
        subgraph Profiles [profiles（可单选/多选）]
            R["react<br/>profile: react → :8011"]
            VE["vue-element<br/>profile: vue-element → :8012"]
            VB["vue-vben<br/>profile: vue-vben → :8010"]
            S["svelte<br/>profile: svelte → :8013"]
        end
        V[("Volumes: pg-data / redis-data / seaweedfs-data")]
        N["共享挂载: nginx/frontend.conf"]
    end

    API --> PG
    API --> RD
    API --> S3
    API -. depends_on healthy .-> PG
    API -. depends_on healthy .-> RD
    R -. depends_on healthy .-> API
    VE -. depends_on healthy .-> API
    VB -. depends_on healthy .-> API
    S -. depends_on healthy .-> API
    PG --- V
    RD --- V
    S3 --- V
    R --- N
    VE --- N
    VB --- N
    S --- N
```

## 2. 前置条件

- Docker Engine / Docker Desktop（Linux 容器模式）与 Compose v2（`docker compose version` 可用）
- 首次构建需要能拉取基础镜像：`golang:1.26.4-alpine`、`alpine`、`node:20-slim`、`nginx:stable-alpine`、`postgres:17-alpine`、`redis:7-alpine`、`chrislusf/seaweedfs:4.51`
- 磁盘空间：后端镜像 + 中间件 + 单个前端构建缓存建议预留 5GB 以上（四个前端依次构建会更占缓存）
- 默认账号：`admin / Abcd@1234`

> 前端镜像构建会在容器内执行 `pnpm install --frozen-lockfile`，首次较慢；后续有 BuildKit 缓存会快很多。
> 不需要在宿主机先执行各端的 `build-local-docker-image.sh`（那个脚本会额外在宿主机装依赖并删除同名容器），直接使用本目录 Compose 即可。

## 3. 只测试后端

在 `deploy/local-test/` 下执行：

```bash
# 启动 postgres / redis / minio / admin-service 并构建后端镜像
docker compose up -d --build

# 等待容器健康（admin-service 健康检查会请求 /admin/v1/captcha）
docker compose ps

# 冒烟验证后端 API
./smoke.sh backend
# 等价于：
curl -fsS http://127.0.0.1:7788/admin/v1/captcha
```

查看日志 / 停止：

```bash
docker compose logs -f admin-service
docker compose down          # 停止并删除容器，保留数据库数据卷
docker compose down -v       # 连同数据卷一起删除（初始化干净库）
```

## 4. 分别测试四个前端

每个命令都会自动带上后端与中间件；首次指定某个前端会构建该前端镜像并启动。

### React（8011）

```bash
docker compose --profile react up -d --build
./smoke.sh react
# 浏览器打开 http://localhost:8011
```

### Vue Element（8012）

```bash
docker compose --profile vue-element up -d --build
./smoke.sh vue-element
# 浏览器打开 http://localhost:8012
```

### Vue Vben（8010）

```bash
docker compose --profile vue-vben up -d --build
./smoke.sh vue-vben
# 浏览器打开 http://localhost:8010
```

### Svelte（8013）

```bash
docker compose --profile svelte up -d --build
./smoke.sh svelte
# 浏览器打开 http://localhost:8013
```

### 切换下一个前端

`down` 会停止当前 project 下的全部容器（默认保留数据卷），切换最省心：

```bash
docker compose --profile react down
docker compose --profile svelte up -d --build
./smoke.sh svelte
```

如果后端要保持运行、只停某一个前端：

```bash
docker compose --profile react stop react
# 或直接移除单个前端容器
docker compose --profile react rm -sf react
```

也可以同时启动多个前端（端口互不冲突）：

```bash
docker compose --profile react --profile svelte up -d --build
```

## 5. 冒烟脚本

```bash
./smoke.sh backend
./smoke.sh react | vue-element | vue-vben | svelte
```

脚本会读取同目录 `.env`（如存在），对指定端检查：

- 后端：`GET /admin/v1/captcha` 返回包含 `captchaId` 的 JSON
- 前端：首页返回 HTML，并且经前端 nginx 代理的 `/admin/v1/captcha` 可达

## 6. 构建与更新

只重新构建/重启某个服务：

```bash
# 前端（以 svelte 为例）
docker compose --profile svelte build svelte
docker compose --profile svelte up -d svelte

# 后端
docker compose build admin-service
docker compose up -d admin-service
```

注意：前端 nginx 在启动时解析 `admin-service` 主机名。如果**只重建了 admin-service 而前端容器没重启**，可能出现上游 IP 缓存导致 502，执行 `docker compose restart <frontend服务名>` 即可。

## 7. 登录、默认账号与账号开通

### 默认种子账号（空库首次启动播种）

| 项 | 值 |
|---|---|
| 用户名 | `admin` |
| 密码 | `Abcd@1234` |
| 邮箱 | `admin@gmail.com`（占位值，未绑定真实邮箱凭证，无法收找回密码邮件） |
| 手机号 | 无（种子未设置 mobile，不能手机号登录） |
| 租户编码 | **留空**（平台租户 tenant 0） |

登录：打开前端 → 用户名 `admin`、密码 `Abcd@1234`、租户编码留空 → 登录。本地测试与生产部署的首启种子完全一致；生产 `init.sh` 只生成基础设施密码/应用密钥，不会改默认 admin 密码，首次登录后务必修改。

### 没有自助注册，账号由管理员开通

- 后端 `RegisterUser` 已移除，没有 `/register` 接口与注册页。
- 平台管理员登录后：
  1. “租户管理 → 租户列表 → 新建”：填租户编码、名称、管理员用户名/手机号/邮箱/初始密码；会同时创建租户、租户管理员角色模板副本和管理员用户；
  2. 租户管理员/租户用户登录时须填写 **租户编码**（租户 `code`），否则按平台租户查询会登录失败；
  3. “组织人员 → 用户管理”可继续创建用户并分配角色；创建时密码留空会使用默认 `Abcd@1234`，请显式设置强密码。
- 忘记密码需要先在通知管理配置 SMTP/SMS 渠道并在个人中心完成邮箱/手机绑定（默认 `admin@gmail.com` 未绑定凭证）；Svelte 端暂未提供账号绑定页，可用 React/Vue 端或 API 完成绑定。
- 登录失败 1 次后触发图形验证码，5 次锁定；验证码答案在 Redis `gowind:captcha:<captchaId>`。
图形验证码读取方式（自动化测试）：

```bash
docker compose exec redis redis-cli --no-auth-warning -a '*Abcd123456' KEYS 'gowind:captcha:*'
docker compose exec redis redis-cli --no-auth-warning -a '*Abcd123456' GET gowind:captcha:<captchaId>
```

- 如果希望通过 `/events` 验证 SSE：从后端 `admin-service` 直接排查可使用 `http://localhost:7789/events`；前端页面统一走 `http://localhost:<前端端口>/events`（经 nginx 无缓冲代理）。

## 8. 可选能力配置

### 打印模板「服务端 PDF」

后端镜像默认 `WITH_PRINT_BROWSER=0`（体积小、启动快），`RenderPdf` 端点会提示未安装浏览器。
需要测试服务端 PDF 时，在 `.env` 中设置：

```dotenv
WITH_PRINT_BROWSER=1
```

然后重建后端镜像：

```bash
docker compose build admin-service
docker compose up -d admin-service
```

该开关会在后端镜像安装 Chromium 与 CJK 字体，镜像体积约增加 400MB。

### AI 功能与本地 mock LLM

- AI 对话 / 智能问数 / 打印 AI 生成需要在管理页配置可用的 AI Provider（OpenAI 兼容端点）。
- 后端容器已添加 `host.docker.internal:host-gateway`，容器内可访问宿主机服务；本地 mock LLM 可监听宿主机 `18080`，Provider Base URL 填 `http://host.docker.internal:18080/v1`。
- 本目录的 PostgreSQL 使用官方 `postgres:17-alpine`，未安装 `pgvector` 扩展，知识库向量检索相关迁移会降级禁用（后端仍可启动，其他功能正常）；如要完整测试 RAG，可将 compose 中 postgres 镜像替换为带 pgvector 的镜像（并确认扩展可用）。

### 文件上传 / 缩略图

已内置 SeaweedFS（服务名沿用 `minio`），后端 `oss.yaml` 默认依赖它；文件管理、头像上传、BI 缩略图测试请确保 `minio` 容器运行。

## 9. 常见问题

1. **端口被占用**
   - 宿主机已有本地 dev 服务或依赖容器时，复制 `.env.example` 为 `.env` 修改端口（如 `BACKEND_HTTP_PORT=17788`、`POSTGRES_PORT=25432`），再执行 compose 命令；`smoke.sh` 会自动读取 `.env`。
   - 或在启动前停掉宿主机的 `7788/7789/5432/6379` 相关进程/容器。

2. **ARM64 / Apple Silicon 后端启动报 exec format error**
   - `backend/Dockerfile` 中编译固定了 `GOARCH=amd64`；在 ARM 宿主机构建时请设置 `DOCKER_DEFAULT_PLATFORM=linux/amd64`（走模拟，较慢）或调整后端 Dockerfile 的 `GOARCH`。

3. **前端构建失败或很慢**
   - 首次构建需要拉取 node/nginx 镜像并在容器内安装依赖；先只构建单个前端排查：
     ```bash
     docker compose --profile react build react
     ```
   - 如之前手动装在宿主机目录的 `node_modules` 或 `dist`/`build` 干扰，无需删除；镜像构建上下文已通过各端 `.dockerignore` 排除（Svelte 端也已补充 `.dockerignore`）。
   - 依赖 pnpm lockfile 必须与 `package.json` 一致，否则 `--frozen-lockfile` 会失败。

4. **后端构建拉依赖慢**
   - `backend/Dockerfile` 使用 `GOPROXY=https://goproxy.cn,direct`；国内网络可直接使用，若需代理请给 Docker daemon 配置代理后重试。

5. **登录提示需要验证码 / 多次失败被限制**
   - 按第 7 节从 Redis 读取验证码；或 `docker compose restart redis` 清理失败计数与旧验证码（数据卷保留但 Redis 不落盘 AOF）。

6. **想彻底清理**
   ```bash
   docker compose --profile "*" down -v --rmi local
   ```
   `--rmi local` 会删除本目录 Compose 构建出的本地镜像。
