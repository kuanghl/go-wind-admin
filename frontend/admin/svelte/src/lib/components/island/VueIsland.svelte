<script lang="ts">
	import { onDestroy } from 'svelte';
	import {
		createApp,
		h,
		reactive,
		ref as vueRef,
		type App,
		type Component as VueComponent,
	} from 'vue';

	export interface VueIslandModule {
		component: VueComponent;
		/** 在 Vue setup 上下文中执行（provideBiEnv 等依赖 setup 上下文的调用放这里） */
		setup?: () => void;
	}

	let {
		loader,
		props = {},
		events = {},
		onready,
		class: className = '',
	}: {
		loader: () => Promise<VueIslandModule>;
		props?: Record<string, unknown>;
		events?: Record<string, (...args: unknown[]) => void>;
		onready?: (api: { getInstance: () => unknown }) => void;
		class?: string;
	} = $props();

	let host: HTMLDivElement | undefined;
	let app: App | null = null;
	let currentLoader: (() => Promise<VueIslandModule>) | null = null;
	let currentEvents = $state<Record<string, (...args: unknown[]) => void>>({});

	const reactiveProps = reactive<Record<string, unknown>>({});

	$effect(() => {
		Object.assign(reactiveProps, props);
	});

	$effect(() => {
		currentEvents = events;
	});

	$effect(() => {
		const target = host;
		const l = loader;
		if (!target || l === currentLoader) return;
		currentLoader = l;
		let cancelled = false;
		app?.unmount();
		app = null;

		l()
			.then((mod) => {
				if (cancelled || l !== currentLoader) return;
				const compRef = vueRef<unknown>(null);
				const listenerProps: Record<string, unknown> = {};
				for (const key of Object.keys(currentEvents)) {
					const eventProp = `on${key.charAt(0).toUpperCase()}${key.slice(1)}`;
					listenerProps[eventProp] = (...args: unknown[]) => {
						currentEvents[key]?.(...args);
					};
				}
				const root = {
					setup() {
						mod.setup?.();
						return () => h(mod.component, { ...reactiveProps, ...listenerProps, ref: compRef });
					},
				};
				app = createApp(root);
				app.mount(target);
				onready?.({ getInstance: () => compRef.value });
			})
			.catch((error) => {
				console.error('[VueIsland] mount failed:', error);
			});

		return () => {
			cancelled = true;
		};
	});

	onDestroy(() => {
		app?.unmount();
		app = null;
		currentLoader = null;
	});
</script>

<div bind:this={host} class={className}></div>
