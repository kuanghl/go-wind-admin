# GoWind Admin — Svelte 前端（第 4 端）

Svelte 5（runes）+ SvelteKit 3 纯 SPA（`adapter-static`）+ Tailwind v4 + shadcn-svelte（bits-ui）。

```bash
pnpm install
pnpm dev        # http://localhost:15900（/admin 代理到 http://127.0.0.1:7788）
pnpm run typecheck
pnpm run build  # 输出 build/，nginx try_files $uri $uri/ /index.html
```

- 机制层复用 `@go-wind/admin-core`（transport/SSE/storage/crypto/PaginationQuery/makeUpdateMask），宿主侧 Svelte 绑定在 `src/lib/core/`。
- API 客户端由 `backend/Makefile ts` 的 `buf.svelte.admin.typescript.gen.yaml` 生成到 `src/api/generated/`（禁止手改）。
- 页面/路由/CRUD 约定见 [AGENTS.md](./AGENTS.md) 与 [docs/crud_module_guide/svelte.md](../../../docs/crud_module_guide/svelte.md)。
- 当前基线：机制层 + 登录/布局/仪表盘 + 全部 51 个路由页面（配置化 CRUD + CSV 导入导出 + 批量删除），BI（`@go-wind/bi-vue`）、工作流（`@go-wind/flow-designer-vue`）、打印模板（`@go-wind/print-canvas`）以 Vue island 复用；支持 keep-alive、锁屏、代租户切换、MFA/会话管理、菜单 MERGE 同步与 SSE 事件消费。
