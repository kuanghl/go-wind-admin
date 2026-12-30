import { fileURLToPath } from 'node:url'
import { defineUserConfig } from 'vuepress'
import { defaultTheme } from '@vuepress/theme-default'
import { viteBundler } from '@vuepress/bundler-vite'
import { searchPlugin } from '@vuepress/plugin-search'

const rootSidebar = [
  {
    text: '开发与协作',
    collapsible: false,
    children: [
      { text: '改一个字段速查', link: '/field_change_guide.html' },
      { text: '新增 CRUD 模块手册', link: '/crud_module_guide/' },
      { text: 'AI 协同开发', link: '/ai_collaboration.html' },
      { text: '只保留一个前端', link: '/adopt-one-frontend.html' },
      { text: '后端项目结构', link: '/backend_project_struct.html' },
      { text: '列表查询规则', link: '/list_query_rule.html' },
    ],
  },
  {
    text: '认证、权限与多租户',
    collapsible: false,
    children: [
      { text: '认证与令牌', link: '/authentication.html' },
      { text: '前端权限模型', link: '/frontend_authority.html' },
      { text: '多租户隔离', link: '/tenant_isolation.html' },
      { text: '数据权限范围', link: '/data_scope_design.html' },
      { text: '审计日志生产者', link: '/audit-log-producer-design.html' },
    ],
  },
  {
    text: 'AI 与智能能力',
    collapsible: false,
    children: [
      { text: 'AI 模块', link: '/ai_module.html' },
      { text: 'AI Agent 编排', link: '/ai_agent_orchestration.html' },
    ],
  },
  {
    text: '功能子系统',
    collapsible: true,
    children: [
      { text: '通知域设计', link: '/notification_domain_design.html' },
      { text: '通知渠道扩展', link: '/notify_channels_expansion.html' },
      { text: '脚本系统', link: '/script_system.html' },
      { text: '任务调度系统', link: '/task_system.html' },
      { text: 'SSE 推送架构', link: '/sse_architecture.html' },
      { text: '系统参数管理', link: '/sys_config.html' },
      { text: '套餐与计费管控', link: '/plan_billing.html' },
      { text: '文件上传链路', link: '/backend_file_upload.html' },
      { text: '打印模板', link: '/print_template.html' },
      { text: 'BI 仪表盘', link: '/bi_dashboard.html' },
      { text: '工作流模块', link: '/workflow_module_design.html' },
      { text: '表单抽屉关闭守卫', link: '/form_drawer_close_guard.html' },
      { text: '设计语言规范', link: '/design-language.html' },
    ],
  },
  {
    text: '部署与运维',
    collapsible: false,
    children: [
      { text: '后端部署', link: '/backend_deploy.html' },
      { text: '备份恢复演练', link: '/backup-restore-drill.html' },
      { text: 'Windows 本地启动', link: '/windows-startup-guide.html' },
      { text: '后端开发环境准备', link: '/backend_development_environment_preparation.html' },
      { text: '前端开发环境准备', link: '/frontend_development_environment_preparation.html' },
    ],
  },
  {
    text: '文章与品牌',
    collapsible: true,
    children: [
      { text: '通知订阅设计文章', link: '/articles/2026-12-notification-subscription-design.html' },
      { text: '工作流引擎集成文章', link: '/articles/2026-12-workflow-engine-integration.html' },
      { text: '品牌资产', link: '/brand/' },
    ],
  },
]

const tutorialSidebar = [
  {
    text: '教程',
    collapsible: false,
    children: [
      { text: '教程索引', link: '/tutorial/' },
      { text: '01 架构全景', link: '/tutorial/01-architecture-overview.html' },
      { text: '02 从零跑起来', link: '/tutorial/02-get-it-running.html' },
      { text: '03 代码生成链路', link: '/tutorial/03-codegen-chain.html' },
      { text: '04 第一个业务模块', link: '/tutorial/04-first-crud-module.html' },
      { text: '05 权限模型', link: '/tutorial/05-permission-model.html' },
      { text: '06 多租户与行级隔离', link: '/tutorial/06-multi-tenant-isolation.html' },
      { text: '07 审计与等保', link: '/tutorial/07-audit-compliance.html' },
      { text: '08 脚本系统入门', link: '/tutorial/08-script-system.html' },
      { text: '09 部署上线', link: '/tutorial/09-deployment.html' },
      { text: '10 AI 模块', link: '/tutorial/10-ai-module.html' },
      { text: '11 通知订阅', link: '/tutorial/11-notification-subscription.html' },
    ],
  },
]

const crudSidebar = [
  {
    text: '新增 CRUD 模块手册',
    collapsible: false,
    children: [
      { text: '手册索引', link: '/crud_module_guide/' },
      { text: '后端', link: '/crud_module_guide/backend.html' },
      { text: 'React', link: '/crud_module_guide/react.html' },
      { text: 'Vue Element', link: '/crud_module_guide/vue-element.html' },
      { text: 'Vue Vben', link: '/crud_module_guide/vue-vben.html' },
      { text: 'Svelte', link: '/crud_module_guide/svelte.html' },
    ],
  },
]

const OFFICIAL = 'https://www.gowind.cloud'

export default defineUserConfig({
  // 可选：部署在子路径（如 /docs/）时设置 DOCS_BASE_PATH=/docs/，默认站点根 /
  base: process.env.DOCS_BASE_PATH || '/',
  lang: 'zh-CN',
  title: 'GoWind',
  description: 'GoWind Admin 项目文档（离线站点）',
  bundler: viteBundler(),
  // 离线套件自有 public 资源（logo/favicon）；VuePress 只复制 public 目录，不会自动复制 docs/brand/。
  public: fileURLToPath(new URL('./public', import.meta.url)),
  head: [
    ['link', { rel: 'icon', href: '/favicon.svg' }],
    ['meta', { property: 'og:image', content: 'https://www.gowind.cloud/logo.png' }],
  ],
  plugins: [
    searchPlugin({
      locales: { '/': { placeholder: '搜索' } },
      maxSuggestions: 10,
    }),
  ],
  theme: defaultTheme({
    hostname: 'https://www.gowind.cloud',
    logo: '/logo.svg',
    logoAlt: 'GoWind',
    repo: 'kuanghl/go-wind-admin',
    docsRepo: 'https://github.com/kuanghl/go-wind-admin',
    docsBranch: 'master',
    docsDir: 'docs',
    editLink: true,
    editLinkText: 'Edit this page',
    lastUpdated: true,
    lastUpdatedText: '最近更新：',
    contributors: true,
    contributorsText: 'Contributors',
    colorMode: 'auto',
    colorModeSwitch: true,
    // 与 https://www.gowind.cloud/admin/intro.html 官方产品门户一致的导航结构：
    // 首页 / RushWind / GoWind（含商业产品、行业解决方案、Open Core、开源项目、更多商业产品）/
    // Languages / GitHub。产品门户链接指向官方站；GoWind Admin（后台管理）指向本地文档首页。
    navbar: [
      { text: '首页', link: '/' },
      {
        text: 'RushWind',
        children: [
          { text: '疾风家族总览', link: `${OFFICIAL}/rushwind/intro.html` },
          { text: 'RushWind Admin（企业级后台）', link: `${OFFICIAL}/rushwind/admin.html` },
          { text: 'RushWind CMS（Headless 内容平台）', link: `${OFFICIAL}/rushwind/cms.html` },
          { text: 'RushWind Shop（出海电商）', link: `${OFFICIAL}/rushwind/shop.html` },
          { text: 'RushWind Toolkit（工具链）', link: `${OFFICIAL}/rushwind/toolkit.html` },
        ],
      },
      {
        text: 'GoWind',
        children: [
          { text: 'GoWind 框架（微服务底座）', link: `${OFFICIAL}/framework/intro.html` },
          { text: 'GoWind Toolkit（工具链）', link: `${OFFICIAL}/toolkit/intro.html` },
          {
            text: '商业产品',
            children: [
              { text: 'GoWind IM（即时通讯）', link: `${OFFICIAL}/im/intro.html` },
              { text: 'GoWind Agent（企业 AI 调度中枢）', link: `${OFFICIAL}/agent/intro.html` },
              { text: 'GoWind CRM（B2B 销售管理）', link: `${OFFICIAL}/crm/intro.html` },
              { text: 'GoWind Trade（外贸全流程管理）', link: `${OFFICIAL}/trade/intro.html` },
              { text: 'GoWind IoT（物联网）', link: `${OFFICIAL}/iot/intro.html` },
              { text: 'GoWind MES（制造执行）', link: `${OFFICIAL}/mes/intro.html` },
              { text: 'GoWind CDC（数据管道）', link: `${OFFICIAL}/cdc/intro.html` },
              { text: 'GoWind SDP（零信任网关）', link: `${OFFICIAL}/sdp/intro.html` },
              { text: 'GoWind Trade Radar（外贸选品决策）', link: `${OFFICIAL}/trade-radar/intro.html` },
            ],
          },
          {
            text: '行业解决方案',
            children: [
              { text: '解决方案总览', link: `${OFFICIAL}/solutions/overview.html` },
              { text: '跨境贸易（外贸全链路）', link: `${OFFICIAL}/solutions/trade.html` },
              { text: '企业内控（审批 · 安全 · 审计）', link: `${OFFICIAL}/solutions/internal-control.html` },
              { text: '物联网运维（设备接入到交付）', link: `${OFFICIAL}/solutions/iot-ops.html` },
            ],
          },
          {
            text: 'Open Core（社区开源 · 企业版增强）',
            children: [
              { text: 'GoWind ERP 企业版（业财一体）', link: `${OFFICIAL}/erp/intro.html` },
              { text: 'GoWind WMS 企业版（多货主仓储）', link: `${OFFICIAL}/wms/intro.html` },
              { text: 'GoWind Ops 企业版（运维平台）', link: `${OFFICIAL}/ops-enterprise/intro.html` },
            ],
          },
          {
            text: '开源项目',
            children: [
              { text: 'GoWind Admin（后台管理）', link: '/' },
              { text: 'GoWind CMS（内容管理）', link: `${OFFICIAL}/cms/intro.html` },
              { text: 'GoWind UBA（行为分析）', link: `${OFFICIAL}/uba/intro.html` },
              { text: 'GoWind Shop（电商）', link: `${OFFICIAL}/shop/intro.html` },
              { text: 'GoWind Kanban（协作看板）', link: `${OFFICIAL}/kanban/intro.html` },
              { text: 'GoWind OA（协同办公）', link: `${OFFICIAL}/oa/intro.html` },
              { text: 'GoWind ERP（业财一体）', link: `${OFFICIAL}/erp/intro.html` },
              { text: 'GoWind WMS（多货主仓储）', link: `${OFFICIAL}/wms/intro.html` },
              { text: 'GoWind Ops（运维平台）', link: `${OFFICIAL}/ops/intro.html` },
              { text: 'GoWind IAM（统一认证中心）', link: `${OFFICIAL}/iam/intro.html` },
            ],
          },
          {
            text: '更多商业产品（垂直与研究场景）',
            children: [
              { text: 'GoWind Edu（AI 教育）', link: `${OFFICIAL}/edu/intro.html` },
              { text: 'GoWind Quant（量化研究）', link: `${OFFICIAL}/quant/intro.html` },
              { text: 'GoWind Game Radar（游戏立项决策）', link: `${OFFICIAL}/game-radar/intro.html` },
            ],
          },
        ],
      },
      {
        text: 'Languages',
        children: [
          { text: '简体中文', link: '/' },
          { text: 'English', link: `${OFFICIAL}/en/admin/intro.html` },
        ],
      },
    ],
    sidebar: {
      '/tutorial/': tutorialSidebar,
      '/crud_module_guide/': crudSidebar,
      '/articles/': [
        {
          text: '文章',
          collapsible: false,
          children: [
            { text: '通知订阅设计文章', link: '/articles/2026-12-notification-subscription-design.html' },
            { text: '工作流引擎集成文章', link: '/articles/2026-12-workflow-engine-integration.html' },
          ],
        },
      ],
      '/brand/': [{ text: '品牌资产', link: '/brand/' }],
      '/': rootSidebar,
    },
  }),
})
