# 离线文档构建（deploy/docs-offline）

本目录是 `docs/` 的**独立离线构建套件**，生成器与官方文档站一致：

- **VuePress `2.0.0-rc.20`**
- **`@vuepress/theme-default` `2.0.0-rc.92`**（官方页面同款 `vp-*` 模板、侧栏、导航栏、`Edit this page`、最近更新、Contributors、Prism.js 代码高亮）
- **`@vuepress/bundler-vite` `2.0.0-rc.20`**（Vite 构建）
- **`@vuepress/plugin-search` `2.0.0-rc.92`**（官方同款导航栏搜索框）
- **`sass-embedded`**（默认主题 SCSS 编译）

构建产物与官方站点结构一致：`<meta name="generator" content="VuePress 2.0.0-rc.20">`、`.html` 页面路由、`vp-theme-container` / `vp-navbar` / `vp-sidebar` / `vp-page-meta` 模板类，无在线 CDN / Google Fonts 运行时依赖。

## 目录内容

| 文件 | 作用 |
|---|---|
| `vuepress.config.ts` | VuePress 配置：读取 `../../docs`、默认主题（含官方同款页脚编辑链接/最近更新/Contributors）、Prism.js 高亮、官方产品门户同款导航栏（RushWind / GoWind / Languages / GitHub）、本地搜索、各组文档侧栏 |
| `public/` | 离线站点公共静态资源（`logo.svg`、`favicon.svg`；VuePress 只复制 public，不复制 `docs/brand/`） |
| `package.json` / `package-lock.json` | 固定版本依赖（与官方生成器一致） |
| `prepare-offline.sh` | 在**联网机器**安装依赖并打包 `bundle/node_modules.tar.gz` |
| `build-offline.sh` | 在**离线机器**解压依赖并调用 VuePress 构建，自动创建 `source -> ../../docs` 符号链接、清理临时目录并执行离线校验 |
| `serve-offline.sh` | 启动本地静态服务查看产物（VuePress 资源使用站点根路径 `/assets/...`，不能直接双击 `file://` 打开） |
| `verify-offline.sh` | 校验产物没有外部 JS / CSS / 图片 / 字体运行时依赖，并检查生成器标识 |

生成/缓存目录（已加入本目录 `.gitignore`，不提交）：

- `site/`：离线静态站点输出（VuePress 默认 `dist` 由本套件指定到 `site/`）
- `bundle/`：离线依赖包 `node_modules.tar.gz`
- `node_modules/`：本机依赖目录
- `.vuepress-temp/`、`.vuepress-cache/`、`source`：VuePress 临时目录与指向 `docs/` 的符号链接

## 三步离线构建

### 1. 联网机器准备离线依赖

```bash
cd deploy/docs-offline
./prepare-offline.sh
# 生成 bundle/node_modules.tar.gz（以及 bundle/package*.json）
# 若 npm 默认源较慢，可指定镜像：
# npm_config_registry=https://registry.npmmirror.com ./prepare-offline.sh
```

然后把仓库（至少包含 `docs/` 与 `deploy/docs-offline/`）复制到离线机器。

### 2. 离线机器构建

```bash
cd deploy/docs-offline
./build-offline.sh
```

脚本会：

1. 若 `node_modules/.bin/vuepress` 不存在，自动解压 `bundle/node_modules.tar.gz`；
2. 创建 `source -> ../../docs` 符号链接（让 Vite 从本目录解析 `node_modules`，同时直接构建真实 `docs/` 内容，不复制/不改写源文档）；
3. 调用 VuePress 构建到 `deploy/docs-offline/site/`，临时目录/缓存写入本目录（不会污染 `docs/`）；
4. 执行 `verify-offline.sh` 校验无外部运行时资源依赖。

前置环境：安装 **Node.js >= 20**（当前为 Node 22 验证通过）。离线构建无需网络、无需 `npm install`。

可选指定输出目录：

```bash
SITE_DIR=/path/inside/repo/docs-site ./build-offline.sh
```

### 3. 离线查看

VuePress 产物使用站点根绝对路径（如 `/assets/app-*.js`），不能直接双击 `file://` 打开；请用离线本地静态服务：

```bash
cd deploy/docs-offline
./serve-offline.sh          # 默认 http://127.0.0.1:8000/
# 或
PORT=8080 ./serve-offline.sh
```

## 显示异常与端口访问排查

VuePress 产物里的 CSS/JS 使用站点根绝对路径（`/assets/app-*.js`、`/assets/style-*.css`），以下方式会导致页面无样式/白屏或静态资源 404：

| 现象 | 原因 | 处理 |
|---|---|---|
| 双击 `site/index.html` 后页面错乱/空白 | `file://` 下 `/assets/...` 指向文件系统根目录 | 必须用本地静态服务（见下） |
| 访问 `http://127.0.0.1:8000/site/index.html` 样式丢失 | 服务根目录不是 `site/`，`/assets/...` 找不到 | 运行 `./serve-offline.sh`（服务根目录指向 `site/`），访问根路径 `/` |
| 宿主机/其他机器访问不了 `127.0.0.1:8000` | `serve-offline.sh` 默认只监听 `127.0.0.1` | 使用 `HOST=0.0.0.0 PORT=8000 ./serve-offline.sh`；远程环境还需端口转发（见下） |
| 部署到子路径（如 `http://host/docs/`）后资源 404 | 产物按站点根生成，未设置 `base` | 设置 `DOCS_BASE_PATH=/docs/ ./build-offline.sh` 重新构建 |

本地访问：

```bash
cd deploy/docs-offline
./serve-offline.sh
# 浏览器打开 http://127.0.0.1:8000/ （必须是根路径，不要加 /site/）
```

需要端口转发/跨机器访问时：

```bash
# 1) 监听所有网卡（WSL / Docker / 远程 Linux）
HOST=0.0.0.0 PORT=8000 ./serve-offline.sh

# 2) 远程服务器 SSH 隧道（本地浏览器访问 http://127.0.0.1:8000/）
ssh -L 8000:127.0.0.1:8000 user@server

# 3) VS Code Remote / WSL：在 Ports（端口）面板转发 8000（或让其自动转发）
#    WSL2 默认 http://localhost:8000 通常可直接访问；若不行再手动转发
```

若在防火墙/云服务器上通过 `HOST=0.0.0.0` 直接暴露端口，请自行限制来源 IP，离线文档无鉴权。

## 与官方文档站的一致性

| 项目 | 配置来源 | 当前套件 |
|---|---|---|
| 生成器 | 官方页面 `<meta name="generator">` | `VuePress 2.0.0-rc.20` |
| 主题 | 官方 `vp-theme-container` / `vp-navbar` / `vp-page-meta` 模板 | `@vuepress/theme-default 2.0.0-rc.92` |
| 代码高亮 | 官方 `data-highlighter="prismjs"` | theme-default 内置 Prism.js |
| 搜索 | 官方导航栏 `搜索` 输入框 | `@vuepress/plugin-search` 本地搜索（离线可用） |
| SEO | 官方 `og:*` + canonical | theme-default SEO + `og:image` |
| 页面 meta | 官方 Edit this page / 最近更新 / Contributors | 已开启，指向 `kuanghl/go-wind-admin` 的 `master` 分支 `docs/` |
| 主题切换 | `vuepress-color-scheme` + `--vp-c-bg` | 默认主题自带 |
| 导航 | 官方分组下拉导航 + 侧栏 | 按本仓 `docs/` 内容配置分组导航与各目录侧栏 |

已为 VuePress 兼容性修正一处文档裸尖括号：`docs/notification_domain_design.md` 中 `answered <status>` 改为行内代码 ``answered `<status>` ``，避免被 Vue 当作未闭合组件标签编译；`docs/list_query_rule.md` 中的 `<br>` 继续按默认主题 HTML 渲染。

## 约束与注意

- 站点内容实时读取 `../../docs` 下的 Markdown 与本地图片；修改文档后重新运行 `./build-offline.sh` 即可。
- 导航栏按官方产品门户结构配置：产品/方案/RushWind 等链接指向 `https://www.gowind.cloud`；`GoWind Admin（后台管理）` 与「首页」指向离线文档本地首页 `/`；`Languages` 中 English 指向官方英文站。离线断网时外部门户链接不可达，属预期。
- `docs/` 内存在指向仓库维护文件（如 `../AGENTS.md`、`../deploy/README.md`、`../backend/...`）的链接；VuePress 会给出 `Broken links found` 警告（不影响构建），这些维护链接在离线站点中仍然指向仓库相对路径，不属于 `docs/` 发布内容。
- 默认主题通过 `@vuepress/plugin-git` 读取 git 历史展示最近更新与 Contributors，因此在完整 git 仓库内构建可保留这些信息（通过 `source` 符号链接仍能读取源文档 git 历史）。
- 离线依赖包与 Node 版本/平台相关：请在目标离线机器同平台/Node 大版本上执行 `prepare-offline.sh`；若需跨平台离线，可在目标平台重新打包 `node_modules.tar.gz`。
- 更新 VuePress/主题版本时修改 `package.json` 后执行 `npm install --legacy-peer-deps` 生成新锁文件，再执行 `./prepare-offline.sh` 重新打包。
