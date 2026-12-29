# GoWind Admin — Svelte 端开发指南

第 4 套并列前端：Svelte 5（runes）+ SvelteKit 3 纯 SPA（`adapter-static`，`ssr=false`）+ TypeScript + Vite 8 + Tailwind v4 + shadcn-svelte（bits-ui）+ lucide-svelte。

## 命令（在本目录执行）

| 任务 | 命令 |
|---|---|
| 安装 | `pnpm install` |
| 开发（端口 15900） | `pnpm dev` |
| 类型检查门禁 | `pnpm run typecheck`（= `svelte-kit sync && svelte-check --threshold error`） |
| 完整检查 | `pnpm run check` |
| 生产构建（输出 `build/`） | `pnpm run build` |
| 本地容器镜像 | `scripts/deploy/build-local-docker-image.sh` |

## 目录

```
src/
  routes/+layout.ts(+layout.svelte)   仅 SPA 壳：ssr=false、bootstrap()、Toaster
  routes/+page.svelte、[...path]/+page.svelte   统一渲染 SpaRouter（catch-all）
  lib/core/       机制层：env/request/auth/access/preferences/i18n/errors/sse/bootstrap/tenant
  lib/router/     路由引擎：types、modules/*（契约镜像）、access/pages/PageHost、SpaRouter
  lib/layouts/    MainLayout / SiderMenu / HeaderContent / TabsBar / PreferencesPanel / UserLayout / BlankLayout
  lib/components/ui/       shadcn-svelte 生成组件（CLI 生成，勿手改）
  lib/components/crud/     ListTable / SearchForm / DrawerForm（含关闭守卫）
  lib/composables/         use-drawer-close-guard.svelte.ts
  lib/stores/              tabs.svelte.ts / ui.svelte.ts
  lib/locales/{zh-CN,en-US}/_core/*.json、_core/routes/*.json、_modules/*.json
  lib/pages/app/           业务页面（页面 key = 相对路径，如 opm/position）
  lib/pages/core/          登录/MFA/SSO/忘记密码/错误页
  api/generated/           生成产物（禁止手改/格式化）
  api/client.ts            请求适配（RequestClient → 生成 ClientTransport）
  api/hooks/               页面调用的 API 函数（fetchListX/createX/updateX/deleteX）
```

## 约定与铁律

- **路由契约**：`lib/router/modules/*.ts` 是 `backend/pkg/constants/route_authority.go` 的镜像（`scripts/check-route-authority.mjs` 扫描）。必须是纯对象字面量：`path`、`meta.authority` 只能写字符串/数组字面量，开放路由**省略** `authority`；类型放 `lib/router/types.ts`，认证/错误路由不放 `modules/`。使用 canonical 路径（`/analytics`、`/workspace`）。
- **错误码镜像**：`lib/locales/<lng>/_core/errors.json` 必须与其它三端逐条一致（`scripts/check-error-reasons.mjs`）；`lib/core/errors.ts` 中保留 `ns: 'errors'` 与 `` `reason.${reason}` `` 字面量（resolver pin）。
- **updateMask**：所有更新走 `makeUpdateMask(Object.keys(values))`（`@go-wind/admin-core`），禁止手写字面量（`check-update-mask-allowlists.mjs` 扫描 `src/**` 含 `.svelte`）。
- **搜索/分页**：`new PaginationQuery({ paging, formValues })` + `toRawParams()`；字符串自动 `__contains`，ID 等保持 EQ。
- **CRUD 写体**：create `{ data: {...} }`；update `{ id, data, updateMask }`；delete `{ id }`。
- **表单抽屉关闭守卫**（`docs/form_drawer_close_guard.md`）：`DrawerForm` 已内置——遮罩/ESC/X/取消四条路径统一 `requestClose()`，脏数据弹确认（`common.drawer.unsavedMessage` / `discardButton`），提交成功 `markClean()`。新抽屉复用 `DrawerForm` 或 `use-drawer-close-guard.svelte.ts`，不要直接让底层组件自行关闭。
- **不吞错**：catch 必须 `console.error/warn` 带出原始错误对象或重新抛出；错误提示用 `getErrorMsg(error)`。
- **i18n**：`t(key, params?, { ns })`；支持 `{{var}}` 插值；`routes.*`（路由标题）、`pages.*`（页面文案）、`common.*`（通用文案，未指定 ns 时自动回退 common）、`errors`/`login`/`static` 命名空间。
- **样式**：设计令牌见 `src/app.css`（对齐 `docs/design-language.md`）；优先使用 Tailwind + shadcn 变量（`bg-card`/`text-foreground`/`text-gowind-secondary` 等），不写硬编码色值。
- **SvelteKit 3 要点**：`$app/env`（不是 `$app/environment`）、`goto(url, { replace: true })`、`$app/state` 的 `page`；适配器配置在 `vite.config.ts` 的 `sveltekit({ adapter })`（无 svelte.config.js）。`import.meta.glob` 仅用于 `lib/pages/app/**/index.svelte` 页面映射与 locale JSON。
- **访问控制**：frontend 模式按 `meta.authority` 过滤（`filterFrontendRoutes`）；backend 模式走 `GetNavigation`（`mapBackendRoutes`，失败不静默回退）；权限码/角色/字段隐藏来自 `GetMyPermissionCode`（`lib/core/access.svelte.ts`）。
- **keep-alive**：`meta.keepAlive`（模块父路由继承）经 `KeepAliveHost` 缓存已访问页面（上限 8，标签关闭/登出/切换路由模式清理），隐藏页保留状态不销毁。
- **Vue island**：`lib/components/island/VueIsland.svelte` + `designer-loaders.ts` 挂载 `@go-wind/bi-vue`（BI 仪表盘/设计器）、`@go-wind/flow-designer-vue`（工作流设计器弹窗）、`@go-wind/print-canvas`（打印模板设计器弹窗）；`provideBiEnv` 在 Vue setup 上下文执行。
- **CRUD 套件**：`EntityCrudPage` 支持配置化列/表单/搜索、工具栏扩展 `toolbar` snippet、行操作扩展 `extraActions` snippet、表单扩展 `formExtra` snippet、CSV 导入/导出、勾选批量删除；`DrawerForm` 支持 `extra` snippet、`dict` 字段与 `date` 输入；`SearchForm` 支持文本/下拉筛选；组件：`ListTable`/`SearchForm`/`DrawerForm`/`TableActions`/`ExportButton`/`ImportButton`/`StatusTag`/`DictSelect`/`AccessControl`。
- **业务对齐**：`sync-menus.ts` 实现 MERGE 菜单同步（菜单/接口/权限页有同步按钮）；组织架构为树形页、用户管理为左组织树+右列表+详情页；角色页支持权限勾选/数据范围/授权组织/字段隐藏配置与父角色继承上限（切换父角色拉取父角色权限集合并收敛子角色权限）；字典页支持字典类型 CRUD + 字典项二级管理（按语言列表逐语言编辑标签/描述）；文件页支持上传/下载/删除；租户页支持在营/回收站、创建租户并开通管理员、用量与配额展示、数据清理、恢复/彻底删除；套餐页支持套餐 CRUD、模块白名单与配额子管理；个人中心含 MFA 绑定解绑与活跃会话下线；Header 含代租户切换与锁屏；AI 聊天含会话列表/重命名/删除/消息历史/markdown 渲染/SSE 分片与工具帧、知识库选择，智能问数含多轮历史/表格与图表切换，知识库支持文档列表/文本与文件入库/删除；站内信编辑器为净化后的富文本；偏好项含页面切换动画（StorageManager 持久化）。
- **高级子系统交互**：工作流审批中心含待办/已办/我的申请任务列表、审批动作（通过/驳回/转办/加签）、任务详情（表单+审批历史）、提交申请、流程定义新建/设计/发布/禁用（平台全域视图门控）与请假 demo（平台范围提示/筛选/日期与天数预估/撤回删除确认）；打印模板设计器支持 create/edit/copy/ai-generate 四态、基础信息与示例数据字段派生、预览与浏览器打印，页面支持复制派生与 AI 一句话生成，用户列表支持单行/批量打印与服务端 PDF（`PrintTemplatePrintModal` + `print-dialog` store）；BI `provideBiEnv` 注入 `biResolvers`（api 型数据集按 `params.path/method/query/body/itemsKey` 经 `requestPath` 取数），管理页支持缩略图列/预览/设计/复制/版本历史恢复/内置禁删，设计器支持本地草稿（按租户+用户隔离）、画布改动防抖自动保存（version 乐观锁冲突刷新）、全屏、缩略图捕获上传，仪表盘支持本地草稿视图、全屏与自适应设计宽度；AI 知识库文档管理支持纯文本与文件上传（txt/md/docx/pdf）；Vue island 见上。

## 验证

```bash
pnpm run check && pnpm run build
# parity（仓库根目录）
node scripts/check-route-authority.mjs
node scripts/check-error-reasons.mjs
node scripts/check-update-mask-allowlists.mjs
```

E2E：后端启动后访问 `http://localhost:15900`，`admin / Abcd@1234` 登录；`docs/design-language.md`、`docs/form_drawer_close_guard.md`、`docs/list_query_rule.md`、`docs/frontend_authority.md` 为行为依据。

## UI 设计方向与 skills（仅 Svelte 端）

- 改 UI、布局、动效、文案或无障碍前，先读本目录 `DESIGN.md` 确认视觉方向和设计 dials。
- 项目根 `.qoder/skills/` 已安装 antislop 系列、`ui-ux-pro-max`（可用 `scripts/search.py` 检索设计数据）；`.agents/skills/emil-design-eng` 提供动效与组件打磨规则。这些 skills 仅用于 Svelte 前端的设计工作，不改变其他三端的代码与规范。
- 交付前按 antislop Delivery Gate 做 PASS/FAIL 自查并记录浏览器或构建验证证据；避免新增无来源的数据、死控件、无意义装饰和 em dash 文案。
