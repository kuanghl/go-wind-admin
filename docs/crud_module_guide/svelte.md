# Svelte 端页面开发指南（frontend/admin/svelte）

> 与其他三端（react / vue-element / vue-vben）并列的第 4 套前端。React 端仍是行为基准；Svelte 端以 `lib/core` 机制层 + `lib/components/crud` 套件实现同等行为。

## 1. 目录与命名

- 页面：`src/lib/pages/app/<模块>/<页>/index.svelte`，页面 key = `<模块>/<页>`（如 `opm/position`）。
- 路由模块：`src/lib/router/modules/<域>.ts`（纯对象字面量，contract 镜像；开放路由省略 `authority`）。
- API hooks：`src/api/hooks/<entity>.ts`（`fetchListX` / `createX` / `updateX` / `deleteX`），页面直接导入。
- 文案：`src/lib/locales/<zh-CN|en-US>/_core/routes/<域>.json`（路由标题，`routes.<域>.<页>`）与 `_modules/<entity>.json`（页面文案，通过 `pages.<entity>.*` 访问）。
- 复用组件：`ListTable`（列/分页/空态/加载/操作 snippet，`image: true` 缩略图列）、`SearchForm`（文本/下拉筛选）、`DrawerForm`（配置化表单 + 关闭守卫 + `date` 输入）、`ConfirmDialog`、`AppIcon`。

## 2. CRUD 页面标准骨架（参考 `src/lib/pages/app/opm/position/index.svelte`）

1. **列表加载**：
   ```ts
   const query = new PaginationQuery({ paging: { page, pageSize }, formValues });
   const resp = await fetchListPositions(query);
   rows = resp.items ?? [];
   total = Number(resp.total ?? 0);
   ```
   `formValues` 的字符串字段会被序列化为 `field__contains`；ID 字段保持 EQ。
2. **创建 / 更新**：`DrawerForm` 的 `onSubmit` 里：
   - create：`createX(payload)`
   - update：`updateX(id, payload)`，hook 内必须 `updateMask: makeUpdateMask(Object.keys(values))`，禁止手写 mask。
   - 成功后 toast + 关闭抽屉 + 重新 `load()`。
3. **删除**：`ConfirmDialog` 确认后调用 `deleteX(id)`，再刷新列表。
4. **错误处理**：hook/页面不要吞错；页面 catch 里 `console.error('[X] ...:', error)` + `toast.error(getErrorMsg(error))`；`DrawerForm` 会自动提示提交失败。
5. **抽屉关闭**：统一复用 `DrawerForm`（四关闭路径 + 脏检查）；自定义抽屉必须用 `use-drawer-close-guard.svelte.ts`。

## 3. 路由与权限

- 在 `src/lib/router/modules/<域>.ts` 增加/修改路由对象，`component` 填页面 key；不要写 spread/变量，否则 `check-route-authority.mjs` 无法解析。
- 新路径先登记到 `backend/pkg/constants/route_authority.go`，再跑 `node scripts/check-route-authority.mjs --write` 回写四端镜像。
- 未实现页面无需建占位文件：路由命中但无 `index.svelte` 时自动显示 ComingSoon。

## 4. 校验命令

```bash
cd frontend/admin/svelte && pnpm run typecheck && pnpm run build
# 仓库根目录
node scripts/check-route-authority.mjs && node scripts/check-error-reasons.mjs && node scripts/check-update-mask-allowlists.mjs
```

## 5. 当前进度（Phase 1/2/3 基线）

- 机制层（请求/刷新/SSO/MFA/权限/偏好/i18n/SSE/错误码）+ 登录/MFA/SSO/忘记密码/错误页 + MainLayout/Tabs/偏好面板 + keep-alive（`KeepAliveHost`，meta.keepAlive 继承，上限 8，标签关闭/登出/切换路由模式清理）。
- 51 个路由 component key 全部有页面：核心 CRUD 与日志/通知/站内信/租户/系统/文件/任务/监控等由 `src/api/hooks/crud.ts`（`standardCrud`/`makeCrud`）驱动，页面通过 `EntityCrudPage` 配置列/表单/搜索；用户/职位/个人中心/在线会话/站内信编辑/AI 对话与问数/工作流请假/BI/打印模板等为定制页。公共字段标签在 `_core/fields.json`（`tf()`）。
- Vue island：`lib/components/island/VueIsland.svelte` + `designer-loaders.ts` 挂载 `@go-wind/bi-vue`（BI dashboard/designer）、`@go-wind/flow-designer-vue`（工作流设计器弹窗）、`@go-wind/print-canvas`（打印模板设计器弹窗）；样式按需动态 import 对应 `style.css`。
- Phase 4 对齐：CSV 导入/导出、批量删除、净化富文本编辑器、页面切换动画偏好（StorageManager 持久化）、MFA/会话自助管理、锁屏、代租户切换、角色权限/数据范围/字段权限配置、父角色继承上限校验、菜单 MERGE 同步、AI SSE 分片与站内信提醒、字典项二级管理、文件上传/下载、AI 知识库文档管理、工作流审批动作/任务详情/提交申请、BI api 数据集 resolver、打印模板预览/打印均已落地。
- 高级交互已补齐：字典项逐语言 i18n 管理、角色父级权限上限、文件上传/下载、租户回收站/用量清理/创建管理员、套餐配额与模块白名单、AI 知识库文档与文件上传、AI 对话会话历史/重命名/删除/markdown/SSE 工具帧/知识库选择、智能问数多轮历史与表格/图表切换、工作流审批动作/任务详情/定义新建与发布禁用、BI 数据集 resolver/缩略图/复制/版本历史/草稿自动保存/全屏、打印模板四态设计器/AI 生成/复制/批量打印/服务端 PDF、请假 demo。
