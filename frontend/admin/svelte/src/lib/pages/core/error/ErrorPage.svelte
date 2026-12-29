<script lang="ts">
	import { goto } from '$app/navigation';
	import { Button } from '#lib/components/ui/button/index.js';
	import { t } from '#lib/core/i18n.svelte.js';

	let {
		code = '404',
		embedded = false,
	}: {
		code?: '401' | '403' | '404' | '500' | 'offline' | 'comingSoon';
		embedded?: boolean;
	} = $props();

	const title = $derived(t(`http.${code}.title`, undefined, { ns: 'static' }));
	const description = $derived(t(`http.${code}.description`, undefined, { ns: 'static' }));
</script>

<div
	class="flex w-full flex-col items-center justify-center gap-3 text-center {embedded
		? 'min-h-[320px] rounded-xl border bg-card py-16 shadow-card'
		: 'min-h-screen bg-background p-6'}"
>
	<div class="text-5xl font-bold tracking-tight text-gowind-secondary">{title}</div>
	<p class="max-w-md text-sm text-gowind-secondary">{description}</p>
	<div class="flex gap-2">
		<Button variant="outline" onclick={() => history.back()}>
			{t('back', undefined, { ns: 'static' })}
		</Button>
		<Button onclick={() => goto('/')}>{t('backHome', undefined, { ns: 'static' })}</Button>
	</div>
</div>
