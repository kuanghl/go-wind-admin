<script lang="ts">
	let {
		value,
	}: {
		value: unknown;
	} = $props();

	type Tone = 'success' | 'warning' | 'danger' | 'muted' | 'Info';

	const normalized = $derived(String(value ?? '').toUpperCase());
	const tone = $derived.by<Tone>(() => {
		if (value === true) return 'success';
		if (value === false) return 'muted';
		if (['ON', 'ENABLED', 'NORMAL', 'ACTIVE', 'SUCCESS', 'PUBLISHED', 'READ', 'APPROVED', 'CONNECTED'].includes(normalized)) {
			return 'success';
		}
		if (['OFF', 'DISABLED', 'CLOSED', 'DELETED', 'REVOKED', 'WITHDRAWN', 'FAILED', 'FAIL', 'ERROR'].includes(normalized)) {
			return 'danger';
		}
		if (['PENDING', 'SCHEDULED', 'DRAFT', 'EXPIRED', 'LOCKED', 'WARNING'].includes(normalized)) {
			return 'warning';
		}
		return 'muted';
	});
	const toneClass = $derived.by(() => {
		switch (tone) {
			case 'success':
				return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';
			case 'warning':
				return 'bg-amber-500/15 text-amber-600 dark:text-amber-400';
			case 'danger':
				return 'bg-red-500/15 text-red-600 dark:text-red-400';
			default:
				return 'bg-muted text-gowind-secondary';
		}
	});
	const label = $derived(value === true ? 'ON' : value === false ? 'OFF' : String(value ?? '—'));
</script>

<span
	class="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] leading-tight font-medium {toneClass}"
>
	{label}
</span>
