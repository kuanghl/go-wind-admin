export const handleError = ({ error }: { error: unknown }) => {
	// 全局错误观测：保留原始错误对象，保证浏览器端排查有迹可循（不吞错铁律）
	console.error('[SvelteKit] client error:', error);
	return { message: 'Internal Error' };
};
