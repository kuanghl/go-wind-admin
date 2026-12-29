<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '$app/env';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { auth } from '#lib/core/auth.svelte.js';
	import { env } from '#lib/core/env.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { preferences } from '#lib/core/preferences.svelte.js';
	import { businessRoutes } from '#lib/router/routes.js';
	import {
		buildMenu,
		filterFrontendRoutes,
		findRedirect,
		flattenRoutes,
		mapBackendRoutes,
		matchRoute,
		normalizePath,
		pickDefaultPath,
	} from '#lib/router/access.js';
	import type { AppRoute } from '#lib/router/types.js';
	import { getPageLoader } from '#lib/router/pages.js';
	import { ensureTab } from '#lib/stores/tabs.svelte.js';
	import { fetchNavigation } from '#api/hooks/admin-portal.js';
	import MainLayout from '#lib/layouts/MainLayout.svelte';
	import UserLayout from '#lib/layouts/UserLayout.svelte';
	import BlankLayout from '#lib/layouts/BlankLayout.svelte';
	import ErrorPage from '#lib/pages/core/error/ErrorPage.svelte';
	import { AUTH_PAGES, errorCodeForPath, isAuthPath as checkAuthPath } from '#lib/router/config.js';
	import { DEFAULT_HOME_PATH, loginUrlWithRedirect, resolveSafeRedirect } from '#lib/router/guards.js';
	import KeepAliveHost from '#lib/router/KeepAliveHost.svelte';

	let backendRoutes = $state<AppRoute[] | null>(null);
	let backendLoading = $state(false);
	let backendLoadedForToken: string | null = null;

	const pathname = $derived(page.url.pathname);
	const search = $derived(page.url.search);
	const normalizedPath = $derived(normalizePath(pathname));
	const isAuthPath = $derived(checkAuthPath(normalizedPath));
	const errorCode = $derived(errorCodeForPath(normalizedPath));

	const frontendRoutes = $derived(filterFrontendRoutes(businessRoutes));
	const activeRoutes = $derived(
		preferences.accessMode === 'backend' ? (backendRoutes ?? []) : frontendRoutes,
	);
	const flats = $derived(flattenRoutes(activeRoutes));
	const menus = $derived(buildMenu(activeRoutes));
	const defaultPath = $derived(pickDefaultPath(flats));
	const matched = $derived(matchRoute(normalizedPath, flats));
	const matchedLoader = $derived(matched ? getPageLoader(matched.flat.component) : undefined);
	const redirectTarget = $derived(findRedirect(normalizedPath, flats));
	const AuthPage = $derived(AUTH_PAGES[normalizedPath]);
	const backendPending = $derived(
		preferences.accessMode === 'backend' &&
			!!auth.accessToken &&
			(backendLoading || backendRoutes === null),
	);
	const pendingNavigation = $derived(normalizedPath === '/' || !!redirectTarget);

	async function loadBackendRoutes(): Promise<void> {
		if (backendLoading) return;
		backendLoading = true;
		try {
			const resp = await fetchNavigation();
			backendRoutes = mapBackendRoutes(resp.items);
		} catch (error) {
			console.error('[Router] load backend routes failed:', error);
			console.error('[Router] backend route error message:', getErrorMsg(error));
			// 后端模式失败不静默回退前端路由：置空（无菜单/404）
			backendRoutes = [];
		} finally {
			backendLoading = false;
		}
	}

	$effect(() => {
		const mode = preferences.accessMode;
		const token = auth.accessToken;
		if (!auth.ready || !token || mode !== 'backend') return;
		if (backendLoadedForToken === token) return;
		backendLoadedForToken = token;
		void loadBackendRoutes();
	});

	$effect(() => {
		if (!auth.ready) return;
		const p = normalizedPath;
		if (p.startsWith('/auth/')) {
			if (auth.accessToken && !auth.mfaOperationId && p === '/auth/login') {
				const redirect = page.url.searchParams.get('redirect') ?? '';
				void goto(resolveSafeRedirect(redirect, DEFAULT_HOME_PATH), { replace: true });
			}
			return;
		}
		if (errorCodeForPath(p)) return;
		if (!auth.accessToken) {
			void goto(loginUrlWithRedirect(pathname, search), { replace: true });
			return;
		}
		if (backendPending) return;
		if (p === '/') {
			void goto(defaultPath, { replace: true });
			return;
		}
		const redirect = findRedirect(p, flats);
		if (redirect) {
			void goto(redirect, { replace: true });
			return;
		}
		const result = matchRoute(p, flats);
		if (result) {
			const fullPath = result.flat.params.length > 0 ? p : result.flat.fullPath;
			untrack(() => ensureTab({ fullPath, meta: result.flat.meta }));
			if (browser) {
				const title = result.flat.meta.title ? t(result.flat.meta.title) : '';
				document.title = title ? `${title} - ${env.appTitle}` : env.appTitle;
			}
		}
	});
</script>

{#if !auth.ready}
	<div class="flex min-h-screen items-center justify-center bg-background text-sm text-gowind-secondary">
		{t('crud.loading', undefined, { ns: 'common' })}
	</div>
{:else if isAuthPath}
	<UserLayout>
		{#if AuthPage}
			<AuthPage />
		{:else}
			<ErrorPage code="404" embedded />
		{/if}
	</UserLayout>
{:else if errorCode}
	<BlankLayout>
		<ErrorPage code={errorCode} />
	</BlankLayout>
{:else if !auth.accessToken}
	<div class="flex min-h-screen items-center justify-center bg-background text-sm text-gowind-secondary">
		{t('crud.loading', undefined, { ns: 'common' })}
	</div>
{:else if backendPending || pendingNavigation}
	<div class="flex min-h-screen items-center justify-center bg-background text-sm text-gowind-secondary">
		{t('crud.loading', undefined, { ns: 'common' })}
	</div>
{:else}
	<MainLayout {menus} pageTitle={matched?.flat.meta.title} pageIcon={matched?.flat.meta.icon}>
		{#if matched && matchedLoader}
			<KeepAliveHost
				path={normalizedPath}
				loader={matchedLoader}
				keepAlive={matched.flat.keepAlive}
			/>
		{:else if matched}
			<ErrorPage code="comingSoon" embedded />
		{:else}
			<ErrorPage code="404" embedded />
		{/if}
	</MainLayout>
{/if}
