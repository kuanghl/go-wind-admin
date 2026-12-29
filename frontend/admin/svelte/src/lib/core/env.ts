export const env = {
	isDev: import.meta.env.DEV,
	appTitle: import.meta.env.VITE_APP_TITLE || 'GoWind Admin',
	namespace: import.meta.env.VITE_APP_NAMESPACE || 'gowind-admin',
	apiBaseUrl: import.meta.env.VITE_API_URL || '/',
	sseUrl: import.meta.env.VITE_SSE_URL || '/events',
	aesKey: import.meta.env.VITE_AES_KEY || '',
	passwordRsaPub: import.meta.env.VITE_PASSWORD_RSA_PUB || '',
	errorReportEndpoint: import.meta.env.VITE_ERROR_REPORT_ENDPOINT || '',
};
