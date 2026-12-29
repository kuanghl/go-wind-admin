<script lang="ts">
	import { page } from '$app/state';
	import type { MenuNode } from '#lib/router/access.js';
	import { preferences } from '#lib/core/preferences.svelte.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import AppIcon from '#lib/components/AppIcon.svelte';

	let {
		menus,
		pageTitle,
		pageIcon,
	}: {
		menus: MenuNode[];
		pageTitle?: string;
		pageIcon?: string;
	} = $props();

	const pathname = $derived(page.url.pathname);

	interface Crumb {
		key: string;
		title: string;
		path?: string;
		icon?: string;
	}

	function pathMatches(pattern: string, target: string): boolean {
		if (pattern === target) return true;
		if (!pattern.includes(':')) return false;
		const regex = new RegExp(
			`^${pattern
				.split('/')
				.map((seg) => (seg.startsWith(':') ? '[^/]+' : seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
				.join('/')}$`,
		);
		return regex.test(target);
	}

	function findTrail(nodes: MenuNode[], target: string, ancestors: MenuNode[] = []): MenuNode[] | null {
		for (const node of nodes) {
			const trail = [...ancestors, node];
			if (pathMatches(node.fullPath, target)) return trail;
			if (node.children?.length) {
				const found = findTrail(node.children, target, trail);
				if (found) return found;
			}
		}
		return null;
	}

	function findPrefixTrail(nodes: MenuNode[], target: string): MenuNode[] {
		for (const node of nodes) {
			if (target === node.fullPath || target.startsWith(`${node.fullPath}/`)) {
				return [node];
			}
		}
		return [];
	}

	function nodeTitle(node: MenuNode): string {
		return node.title ? t(node.title) : node.fullPath;
	}

	const crumbs = $derived.by((): Crumb[] => {
		if (!preferences.breadcrumbEnable) return [];
		let trail = findTrail(menus, pathname);
		let fallbackTitle = '';
		let fallbackIcon = pageIcon;
		if (!trail) {
			const prefix = findPrefixTrail(menus, pathname);
			const top = prefix[0];
			if (top && pageTitle) {
				trail = [top];
				fallbackTitle = t(pageTitle);
			} else if (pageTitle) {
				trail = [];
				fallbackTitle = t(pageTitle);
			} else {
				trail = prefix;
			}
		}
		const list: Crumb[] = [];
		for (const node of trail ?? []) {
			list.push({ key: node.fullPath, title: nodeTitle(node) });
		}
		if (fallbackTitle) {
			const last = trail?.[trail.length - 1];
			if (!last || pathMatches(last.fullPath, pathname) === false) {
				list.push({
					key: `${pathname}#current`,
					title: fallbackTitle,
					icon: fallbackIcon,
				});
			}
		}
		if (preferences.breadcrumbShowHome) {
			if (!list.some((item) => item.key === '/')) {
				list.unshift({ key: '/', title: t('layout.home'), path: '/', icon: 'lucide:home' });
			}
		}
		if (preferences.breadcrumbHideOnlyOne && list.length <= 1) return [];
		return list;
	});

	const separator = $derived(preferences.breadcrumbStyle === 'background' ? '/' : '>');
	const background = $derived(preferences.breadcrumbStyle === 'background');
</script>

{#if crumbs.length > 0}
	<nav
		aria-label={t('layout.breadcrumb')}
		class="hidden min-w-0 items-center lg:flex {background
			? 'rounded-lg border border-border bg-card px-2 py-1'
			: ''}"
	>
		<ol class="flex min-w-0 items-center gap-1.5 text-xs">
			{#each crumbs as item, index (item.key)}
				<li class="flex min-w-0 items-center gap-1.5">
					{#if index > 0}
						<span class="text-gowind-secondary" aria-hidden="true">{separator}</span>
					{/if}
					{#if item.path && index < crumbs.length - 1}
						<a
							href={item.path}
							class="flex min-w-0 items-center gap-1 truncate text-gowind-secondary transition-colors duration-150 ease-out hover:text-gowind-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
						>
							{#if preferences.breadcrumbShowIcon && (item.icon || index === 0)}
								<span class="shrink-0" aria-hidden="true">
									<AppIcon name={item.icon || 'lucide:home'} size={13} />
								</span>
							{/if}
							<span class="truncate">{item.title}</span>
						</a>
					{:else}
						<span
							class="flex min-w-0 items-center gap-1 truncate font-medium text-gowind-primary"
							aria-current={index === crumbs.length - 1 ? 'page' : undefined}
						>
							{#if preferences.breadcrumbShowIcon && (item.icon || index === 0)}
								<span class="shrink-0" aria-hidden="true">
									<AppIcon name={item.icon || 'lucide:home'} size={13} />
								</span>
							{/if}
							<span class="truncate">{item.title}</span>
						</span>
					{/if}
				</li>
			{/each}
		</ol>
	</nav>
{/if}
