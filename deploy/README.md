# GoWind Admin 部署文档中心（测试 / 生产）

本目录包含两套部署方案，面向不同场景，请勿混用：

| 目录 | 场景 | 文档 |
|---|---|---|
| `deploy/local-test/` | 本机快速验证：后端 + 按需启动 4 个前端中的任意一个/多个 | [`local-test/README.md`](./local-test/README.md) |
| `deploy/production/` | 新机器正式上线：HTTPS、密钥生成、备份、版本更新与回滚 | [`production/README.md`](./production/README.md) |
| `deploy/docs-offline/` | 离线构建项目文档静态站点（VuePress 2 + 官方同款默认主题，无外链/字体/CDN 依赖） | [`docs-offline/README.md`](./docs-offline/README.md) |

---

## 1. 账号与密码管理（本地测试 / 生产通用）

后端首次连接**空数据库**启动时自动播种唯一的平台管理员账号，本地测试与生产部署使用同一套种子逻辑（源码位置：`backend/pkg/constants/default_data.go` 的 `DefaultUsers` / `DefaultUserCredentials`）。

### 1.1 初始管理员账号

| 字段 | 值 | 说明 |
|---|---|---|
| 用户名 | `admin` | 登录表单“用户名”填写该值 |
| 密码 | `Abcd@1234` | `DefaultUserPassword`；满足复杂度要求（≥8 位且至少 3 类字符）；只在空库首启播种时使用 |
| 昵称 / 真实姓名 | `鹳狸猿` / `喵个咪` | 种子展示数据 |
| 邮箱 | `admin@gmail.com` | **占位值**，未绑定 EMAIL 凭证、不能收邮件 |
| 手机号 | **无（空）** | 种子未设置 mobile，**不能使用手机号登录** |
| 所属租户 | 平台租户（tenant 0） | 登录时**租户编码必须留空** |
| 角色 | 平台管理员（`platform:admin`） | 拥有平台全部权限，可管理租户、套餐、用户、角色、系统配置等 |

登录方式：打开前端地址 → 输入：

```text
租户编码：留空
用户名：admin
密码：Abcd@1234
```

> 登录接口的 identifier 支持“用户名 / 邮箱 / 手机号”智能解析（含 `@` 按邮箱查，纯数字按手机号查，其余按用户名查），但默认 admin 只有 `admin` 与占位邮箱 `admin@gmail.com` 可用，**没有默认手机号**。

### 1.2 本地测试 vs 生产部署差异

| 项目 | 本地测试（deploy/local-test） | 生产部署（deploy/production） |
|---|---|---|
| 初始 admin 账号 | `admin / Abcd@1234`（空库首启播种） | **相同**：`admin / Abcd@1234` |
| 基础设施密码/密钥 | 固定开发值（postgres/redis/seaweedfs、JWT 等来自仓库配置或 local-test compose） | 由 `scripts/init.sh` 随机生成到 `.env`/`secrets/`/`runtime/configs/` |
| 初始 admin 密码是否被 init 修改 | 否 | **否**（`init.sh` 只生成基础设施/应用密钥，不改种子 admin 密码） |
| 登录后要求 | 测试方便即可 | **必须立即在“个人中心 → 修改密码”修改默认密码**；生产禁止继续使用 `Abcd@1234` |
| 重置为初始账号 | `docker compose --profile "*" down -v` 删除数据卷后重建会重新播种 | 禁止删库；使用备份恢复/找回密码/第二管理员处置（见 §1.5） |

### 1.3 没有自助注册：账号由管理员开通

后端注册入口 `RegisterUser` 已整体移除，没有 `/register` RPC，三端登录页也没有注册入口——这是**有意的账号治理设计**（避免半注册/孤儿用户），不是部署缺陷。账号开通路径：

1. **平台管理员**登录（租户编码留空）→“租户管理 → 租户列表 → 新建”：
   - 填写租户名称、租户编码 `code`（例如 `acme`）、租户管理员用户名/密码/手机号/邮箱；
   - 后端在同一事务中创建租户、复制租户管理员角色模板、创建租户管理员用户并写入 USERNAME 登录凭证；
   - 创建租户的管理员密码由创建者填写，**不是自动生成**；手机号/邮箱建议填写真实值（用于后续绑定/登录）。
2. **租户管理员 / 租户用户**登录时：
   - “租户编码”必须填写租户的 `code`（如 `acme`，不是租户名称/ID）；租户编码留空会按平台租户（tenant 0）查询，导致登录失败；
   - 登录标识符可用用户名、已设置邮箱或手机号 + 密码。
3. **普通用户**由平台管理员或租户管理员在“组织人员 → 用户管理”创建并分配角色：
   - 密码字段留空时后端会回落到默认密码 `Abcd@1234`；生产务必显式设置强密码；
   - 用户创建只写入 USERNAME 登录凭证；邮箱/手机号字段可以用于登录标识符反查，但“找回密码”还需绑定 EMAIL/PHONE 凭证（见 §1.4）。
4. **可选 SSO（OIDC）**：配置 `SSO_OIDC_*` 环境变量后登录页出现“使用企业账号登录”；`SSO_AUTO_CREATE=true` 时首次 SSO 登录可自动预置用户，属于企业联邦登录而非开放注册。

### 1.4 邮箱 / 手机号 / 忘记密码 / 账号绑定

- 默认 `admin@gmail.com` 仅为种子占位值，**种子只创建了 USERNAME 凭证，没有 EMAIL/PHONE 凭证**；直接点“忘记密码”输入 `admin@gmail.com` 不会真正发码（接口按防枚举语义返回成功）。
- 个人中心“基本资料”表单可修改 `realname / nickname / telephone / region / address / description` 等；**`email` / `mobile` 不会通过普通资料保存更新**，必须走账号绑定流程：
  1. 先在通知管理中配置启用的 **SMTP 邮件渠道**或 **短信渠道**；
  2. 个人中心 → 账号绑定 → 发起绑定（`BindContact`，发送验证码到新邮箱/手机）；
  3. 输入验证码完成验证（`VerifyContact`），后端创建 EMAIL/PHONE 凭证并同步 `sys_users` 的 `email/mobile`；
  4. 完成后“忘记密码”才能按邮箱/手机号发送 10 分钟有效的 6 位重置码，重置成功会吊销该用户全部会话。
- **前端 UI 差异提醒**：React / vue-element / vue-vben 端个人中心有“账号绑定”界面；**Svelte 端目前尚未提供账号绑定界面**（后端接口已具备）。生产选用 `FRONTEND=svelte` 时，在补齐页面之前请暂时通过 React/Vue 端或 API 完成邮箱/手机绑定。

### 1.5 登录失败、验证码与锁定处置

- 同一 IP + 用户名登录失败达到 **1 次** 后，下一次登录会要求图形验证码；失败达到 **5 次** 会锁定一段时间；
- 图形验证码答案存 Redis `gowind:captcha:<captchaId>`，自动化测试可直接读取；登录失败计数/锁定键为 `gowind:login:fail:user:<username>` 与 `gowind:login:fail:ip:<ip>`（应急清理只删这些键，不要清业务数据）；
- 默认 admin 密码被改后遗忘且无法找回时，生产没有后门密码，处置方式：
  1. 若配置了 SMTP/SMS 且 admin 已绑定真实邮箱/手机 → 用“忘记密码”重置；
  2. 若还有其他平台管理员账号 → 在用户管理中重置；
  3. 否则在维护窗口使用更新前/最近备份执行 `deploy/production/scripts/restore-db.sh`（会覆盖备份时间点之后的写入，需评估）；
  4. 建议上线后创建第二个平台管理员备用，并尽早绑定真实邮箱/手机 + 配置通知渠道。

### 1.6 密钥与管理员密码的区别

`deploy/production/scripts/init.sh` 生成的是**基础设施与应用密钥**，与 `admin` 登录密码是两套东西：

- 生成到 `.env` / `secrets/` / `runtime/configs/` 的包括：PostgreSQL/Redis/SeaweedFS 密码、JWT 签名 RSA 密钥对（`secrets/jwt_*.pem`）、登录口令信封 RSA 密钥对（`secrets/password_*.pem` 与前端 `VITE_PASSWORD_RSA_PUB` 配对）、`GOWIND_CRYPTO_KEY`（敏感字段加密 + 公开文件 URL HMAC 签名）；
- `admin / Abcd@1234` 是数据库种子账号，不在 `.env` 中，登录后请在个人中心修改；修改/轮换应用密钥的影响见 `production/README.md` §5.4。

---

## 2. 本地测试部署（deploy/local-test）

### 2.1 网络拓扑图（Mermaid）

```mermaid
flowchart LR
    Browser["浏览器<br/>宿主机 localhost"]

    subgraph Host [宿主机端口映射]
        P_R["react :8011"]
        P_VE["vue-element :8012"]
        P_VB["vue-vben :8010"]
        P_S["svelte :8013"]
        P_API["admin-service REST :7788"]
        P_SSE["admin-service SSE :7789"]
        P_PG["PostgreSQL :15432"]
        P_RD["Redis :16379"]
        P_S3["SeaweedFS S3 :19000 / Web :19333"]
    end

    subgraph Compose [Docker Compose 网络 gowind-local-test / app-tier]
        subgraph FE [前端容器（按 profile 启动，nginx :8080）]
            F_R["react<br/>静态 + /admin /events 代理"]
            F_VE["vue-element<br/>静态 + /admin /events 代理"]
            F_VB["vue-vben<br/>静态 + /admin /events 代理"]
            F_S["svelte<br/>静态 + /admin /events 代理"]
        end
        API["admin-service<br/>REST :7788 / SSE :7789"]
        PG[("PostgreSQL<br/>pg-data")]
        RD[("Redis<br/>redis-data")]
        S3[("SeaweedFS<br/>seaweedfs-data")]
    end

    Browser --> P_R --> F_R
    Browser --> P_VE --> F_VE
    Browser --> P_VB --> F_VB
    Browser --> P_S --> F_S

    F_R -->|/admin/*| API
    F_VE -->|/admin/*| API
    F_VB -->|/admin/*| API
    F_S -->|/admin/*| API
    F_R -.->|/events SSE 无缓冲| API
    F_VE -.->|/events SSE 无缓冲| API
    F_VB -.->|/events SSE 无缓冲| API
    F_S -.->|/events SSE 无缓冲| API

    API --> PG
    API --> RD
    API --> S3
```

### 2.2 容器编排图（Mermaid）

```mermaid
flowchart TB
    subgraph Project [Compose Project: gowind-local-test]
        direction TB
        subgraph Core [基础服务（无 profile，默认启动）]
            PG["postgres<br/>postgres:17-alpine<br/>healthcheck pg_isready"]
            RD["redis<br/>redis:7-alpine<br/>healthcheck redis-cli ping"]
            S3["minio (SeaweedFS)<br/>chrislusf/seaweedfs:4.51"]
            API["admin-service<br/>build ../../backend/Dockerfile<br/>healthcheck /admin/v1/captcha"]
        end
        subgraph Profiles [前端 profiles（可按需单独或同时启动）]
            R["react (profile: react)<br/>:8011 → :8080"]
            VE["vue-element (profile: vue-element)<br/>:8012 → :8080"]
            VB["vue-vben (profile: vue-vben)<br/>:8010 → :8080"]
            S["svelte (profile: svelte)<br/>:8013 → :8080"]
        end
        VC[("Named Volumes<br/>pg-data / redis-data / seaweedfs-data")]
        NC["共享挂载<br/>nginx/frontend.conf → /etc/nginx/nginx.conf"]
        S3C["共享挂载<br/>../../backend/scripts/docker/seaweedfs/s3.json"]
    end

    API --> PG
    API --> RD
    API --> S3
    API -. depends_on healthy .-> PG
    API -. depends_on healthy .-> RD
    API -. depends_on started .-> S3
    R -. depends_on healthy .-> API
    VE -. depends_on healthy .-> API
    VB -. depends_on healthy .-> API
    S -. depends_on healthy .-> API
    PG --- VC
    RD --- VC
    S3 --- VC
    R --- NC
    VE --- NC
    VB --- NC
    S --- NC
    S3 --- S3C
```

### 2.3 本地测试启动/切换流程（Mermaid）

```mermaid
flowchart LR
    A["docker compose up -d --build<br/>仅后端 + 中间件"] --> B["postgres / redis / minio / admin-service 启动"]
    B --> C{"选择前端 profile"}
    C -->|--profile react| R["构建并启动 react → :8011"]
    C -->|--profile vue-element| VE["构建并启动 vue-element → :8012"]
    C -->|--profile vue-vben| VB["构建并启动 vue-vben → :8010"]
    C -->|--profile svelte| S["构建并启动 svelte → :8013"]
    R --> T["./smoke.sh react<br/>检查首页 + /admin/v1/captcha 代理"]
    VE --> T2["./smoke.sh vue-element"]
    VB --> T3["./smoke.sh vue-vben"]
    S --> T4["./smoke.sh svelte"]
    T --> D["docker compose --profile react down<br/>切下一个前端前清理（保留卷）"]
```

---

## 3. 生产部署（deploy/production）

### 3.1 网络拓扑图（Mermaid）

```mermaid
flowchart TB
    User["用户浏览器<br/>HTTPS 443"] -->|DNS: 域名 A 记录| DNS["公网 DNS / 防火墙<br/>仅开放 22 / 80 / 443"]
    DNS -->|80 自动跳转 HTTPS<br/>ACME HTTP-01 证书签发| Caddy["Caddy gateway :80/:443<br/>TLS 终止 + 自动续期"]

    subgraph Host [生产宿主机（单机基线）]
        subgraph Net [Docker Compose 网络 gowind-prod / app-tier（内部，无宿主机端口）]
            Caddy -->|/ 静态资源| FE["所选前端容器（四选一）<br/>nginx :8080"]
            Caddy -->|/admin/*| API["admin-service<br/>REST :7788"]
            Caddy -->|/events* flush_interval -1| SSE["admin-service<br/>SSE :7789"]
            FE -.->|同源构建 /admin /events| Caddy
            API --> PG[("PostgreSQL(pgvector)<br/>pg-data")]
            API --> RD[("Redis AOF<br/>redis-data")]
            API --> S3[("SeaweedFS<br/>seaweedfs-data")]
            API -.->|只读挂载| CFG["runtime/configs/*.yaml<br/>secrets/jwt_*.pem"]
            S3 -.->|只读挂载| S3C["runtime/seaweedfs/s3.json"]
        end
        GW[("Caddy 证书卷<br/>caddy-data / caddy-config")]
        BK["backups/&lt;时间戳&gt;/<br/>postgres.dump + seaweedfs.tar.gz<br/>+ config-secrets.tar.gz（敏感）"]
    end

    Caddy --- GW
    PG -->|backup.sh pg_dump| BK
    S3 -->|backup.sh tar 卷| BK
    CFG -->|backup.sh 归档| BK
    BK -->|异机/离线加密保存| Offsite["异机存储 / 对象存储"]
```

### 3.2 容器编排图（Mermaid）

```mermaid
flowchart TB
    subgraph Project [Compose Project: gowind-prod]
        direction TB
        subgraph Infra [基础设施（无 profile）]
            PG["postgres<br/>pgvector/pgvector:pg17<br/>healthcheck"]
            RD["redis<br/>redis:7-alpine AOF<br/>healthcheck"]
            S3["minio (SeaweedFS)<br/>chrislusf/seaweedfs:4.51"]
        end
        subgraph App [应用服务]
            API["admin-service<br/>${IMAGE_PREFIX}-admin:${IMAGE_TAG}<br/>挂载 runtime/configs:ro<br/>healthcheck /admin/v1/captcha"]
            subgraph FrontProfiles [前端（按 FRONTEND 四选一）]
                FR["react (profile: react)"]
                FVE["vue-element (profile: vue-element)"]
                FVB["vue-vben (profile: vue-vben)"]
                FS["svelte (profile: svelte)"]
            end
            GW["gateway<br/>caddy:2-alpine :80/:443<br/>Caddyfile + HTTPS + /admin + /events"]
        end
        Vol[("Volumes<br/>pg-data / redis-data / seaweedfs-data<br/>caddy-data / caddy-config")]
    end

    API -.-> PG
    API -.-> RD
    API -.-> S3
    API -. depends_on healthy .-> PG
    API -. depends_on healthy .-> RD
    API -. depends_on started .-> S3
    GW -. depends_on healthy .-> API
    GW -->|FRONTEND_HOST=${FRONTEND}:8080| FrontProfiles
    PG --- Vol
    RD --- Vol
    S3 --- Vol
    GW --- Vol
    API --- RC["runtime/configs<br/>render-config.sh 生成"]
    S3 --- S3J["runtime/seaweedfs/s3.json<br/>render-config.sh 生成"]
```

### 3.3 新机器首次部署与更新流程（Mermaid）

```mermaid
sequenceDiagram
    autonumber
    actor Ops as 运维/管理员
    participant Repo as 代码目录 deploy/production
    participant Script as scripts/*.sh
    participant Docker as Docker Compose
    participant Caddy as Caddy gateway
    participant API as admin-service
    participant DB as PostgreSQL/Redis/SeaweedFS

    Ops->>Repo: git clone & checkout release tag
    Ops->>Script: ./scripts/init.sh --hostname domain --email mail --frontend react
    Script->>Script: 生成 .env / secrets（JWT、口令信封 RSA、GOWIND_CRYPTO_KEY、随机密码）
    Script->>Script: render-config.sh 渲染 runtime/configs 与 s3.json
    Ops->>Script: ./scripts/deploy.sh
    Script->>Docker: build admin-service + 所选前端
    Docker->>DB: 启动中间件（健康检查）
    Docker->>API: 启动后端（自动迁移 + 播种 admin/Abcd@1234）
    Docker->>Caddy: 启动 gateway（自动 HTTPS）
    Script->>API: wait_for_stack（健康检查 /admin/v1/captcha）
    Script->>Caddy: smoke.sh（$PUBLIC_URL 首页 + /admin/v1/captcha）
    Ops->>Caddy: 浏览器登录 admin/Abcd@1234（租户编码留空）
    Ops->>API: 立即修改管理员密码（个人中心）

    Note over Ops,DB: 后续版本更新
    Ops->>Repo: git fetch/tag checkout（或准备新镜像 tag）
    Ops->>Script: ./scripts/update.sh --tag v1.2.3 [--pull]
    Script->>DB: 1) backup.sh 备份 DB/SeaweedFS/配置密钥
    Script->>Script: 2) 记录 previous-image-tag
    Script->>Docker: 3) build/pull 新镜像（旧容器继续服务）
    Script->>Script: 4) 切换 .env IMAGE_TAG + render-config
    Script->>Docker: up -d 重建变化容器（后端执行迁移）
    Script->>API: wait_for_stack + smoke.sh
    alt 检查失败
        Ops->>Script: ./scripts/rollback.sh --yes（应用回滚）
        opt 不兼容数据库迁移
            Ops->>Script: ./scripts/restore-db.sh backups/.../postgres.dump --yes
        end
    else 检查通过
        Ops->>API: 观察日志并完成业务验收
    end
```

### 3.4 生产登录、账号开通与找回密码流程（Mermaid）

```mermaid
flowchart TD
    Start["打开 ${PUBLIC_URL} 登录页"] --> Choice{"登录身份？"}
    Choice -->|平台管理员| Admin["用户名 admin<br/>密码 Abcd@1234<br/>租户编码留空"]
    Choice -->|租户管理员/租户用户| Tenant["用户名/邮箱/手机号 + 密码<br/>租户编码填租户 code"]
    Admin --> Login["登录成功（平台 tenant 0）"]
    Tenant --> Login2["登录成功（对应租户）"]

    Login --> CreateTenant["租户管理 → 新建租户<br/>填写租户名称/code + 管理员用户名/手机号/邮箱/初始密码"]
    CreateTenant --> TenantAdmin["生成租户管理员账号<br/>（USERNAME 登录凭证 + 租户管理员角色模板副本）"]
    Login --> UserMgr["用户管理 → 新建用户<br/>设置强密码 + 分配角色"]
    UserMgr --> Tenant

    Login --> Bind["个人中心 → 账号绑定<br/>（React / vue-element / vue-vben 端；Svelte 暂缺页面）"]
    Bind --> Channel{"通知管理已配置<br/>SMTP 邮件 / SMS 短信渠道？"}
    Channel -->|否| ConfigChannel["先配置启用渠道"] --> Bind
    Channel -->|是| Verify["BindContact 发码 → VerifyContact 验证<br/>写入 EMAIL/PHONE 凭证并同步 email/mobile"]
    Verify --> Forgot["忘记密码可用：邮箱/手机收 6 位码<br/>ResetPasswordByCode 重置并吊销全部会话"]
```

---

## 4. 文档导航与相关实现

- 本地测试操作细节：[`local-test/README.md`](./local-test/README.md)
- 生产上线 / 更新 / 回滚 / 备份恢复细节：[`production/README.md`](./production/README.md)
- 账号种子与认证实现：
  - 默认数据：`backend/pkg/constants/default_data.go`
  - 登录 / 验证码 / 限流：`backend/app/admin/service/internal/service/authentication_service.go`
  - 忘记密码 / 重置：`backend/app/admin/service/internal/service/authentication_forgot_password.go`
  - 租户+管理员开通：`backend/app/admin/service/internal/service/tenant_service.go`
  - 用户创建与默认密码回落：`backend/app/admin/service/internal/service/user_service.go`
  - 邮箱/手机绑定：`backend/app/admin/service/internal/service/user_profile_contact.go`
  - 认证机制总览：[`docs/authentication.md`](../docs/authentication.md)
