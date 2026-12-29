<script lang="ts">
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import type { MenuNode } from '#lib/router/access.js';
	import { preferences } from '#lib/core/preferences.svelte.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import SiderMenuItem from './SiderMenuItem.svelte';

	let {
		menus,
		collapsed = false,
		styleType = preferences.menuStyle,
		accordion = preferences.menuAccordion,
	}: {
		menus: MenuNode[];
		collapsed?: boolean;
		styleType?: 'rounded' | 'plain';
		accordion?: boolean;
	} = $props();

	let openPaths = $state<string[]>([]);

	function openPath(path: string): void {
		if (accordion) {
			openPaths = [path];
			return;
		}
		if (!openPaths.includes(path)) openPaths = [...openPaths, path];
	}

	function closePath(path: string): void {
		openPaths = openPaths.filter((item) => item !== path);
	}

	function togglePath(path: string): void {
		if (openPaths.includes(path)) closePath(path);
		else openPath(path);
	}

	function collectAncestors(
		nodes: MenuNode[],
		target: string,
		parents: string[] = [],
	): string[] | null {
		for (const node of nodes) {
			if (node.fullPath === target) return parents;
			if (node.children?.length) {
				const found = collectAncestors(node.children, target, [...parents, node.fullPath]);
				if (found) return found;
			}
		}
		return null;
	}

	function collectPrefixAncestors(nodes: MenuNode[], target: string): string[] {
		for (const node of nodes) {
			if (target.startsWith(`${node.fullPath}/`)) {
				return node.children?.length ? [node.fullPath] : [];
			}
		}
		return [];
	}

	let lastPathname = '';
	$effect(() => {
		const path = page.url.pathname;
		if (path === lastPathname) return;
		lastPathname = path;
		const ancestors = collectAncestors(menus, path) ?? collectPrefixAncestors(menus, path);
		untrack(() => {
			if (ancestors.length === 0) return;
			openPaths = accordion
				? ancestors
				: Array.from(new Set([...openPaths, ...ancestors]));
		});
	});
</script>

<nav
	class="flex flex-col gap-0.5 {collapsed ? 'items-center px-1.5' : 'px-2'}"
	aria-label={t('layout.mainNav')}
>
	{#each menus as node (node.fullPath)}
		<SiderMenuItem
			{node}
			{collapsed}
			{styleType}
			{openPaths}
			{openPath}
			{togglePath}
		/>
	{/each}
</nav>
