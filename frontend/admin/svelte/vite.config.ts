import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), '');
	const port = Number(env.VITE_SERVER_PORT || 15900);

	return {
		plugins: [
			tailwindcss(),
			sveltekit({
				compilerOptions: {
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
				},
				// SPA：无服务端逻辑，构建出静态资源 + index.html 兜底（nginx try_files）。
				adapter: adapter({
					pages: 'build',
					assets: 'build',
					fallback: 'index.html',
					precompress: false,
					strict: true,
				}),
			}),
		],
		// 为后续 Vue island（BI/工作流/打印设计器）预留：Vue esm-bundler 特性开关。
		define: {
			__VUE_OPTIONS_API__: 'true',
			__VUE_PROD_DEVTOOLS__: 'false',
			__VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
		},
		server: {
			port,
			strictPort: true,
			proxy: {
				// 后端路由自带 /admin/v1 前缀，代理不做 rewrite，原样转发。
				'/admin': {
					target: 'http://127.0.0.1:7788',
					changeOrigin: true,
				},
			},
			headers: {
				'X-Content-Type-Options': 'nosniff',
				'Referrer-Policy': 'strict-origin-when-cross-origin',
			},
		},
	};
});
