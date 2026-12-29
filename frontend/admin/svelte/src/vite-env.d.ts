/// <reference types="vite/client" />

interface ImportMetaEnv {
	readonly VITE_ENV?: string;
	readonly VITE_SERVER_PORT?: string;
	readonly VITE_APP_TITLE?: string;
	readonly VITE_APP_NAMESPACE?: string;
	readonly VITE_APP_VERSION?: string;
	readonly VITE_API_URL?: string;
	readonly VITE_SSE_URL?: string;
	readonly VITE_AES_KEY?: string;
	readonly VITE_PASSWORD_RSA_PUB?: string;
	readonly VITE_ERROR_REPORT_ENDPOINT?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
