<script lang="ts">
	let {
		value,
	}: {
		value: unknown;
	} = $props();

	type Tone = 'success' | 'warning' | 'danger' | 'muted';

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
				return 'bg-[color-mix(in_oklch,hsl(var(--success))_16%,transparent)] text-[color:var(--gowind-success-text)]';
			case 'warning':
				return 'bg-[color-mix(in_oklch,hsl(var(--warning))_20%,transparent)] text-[color:var(--gowind-warning-text)]';
			case 'danger':
				return 'bg-[color-mix(in_oklch,hsl(var(--destructive))_16%,transparent)] text-[color:var(--gowind-danger-text)]';
			default:
				return 'bg-muted text-gowind-secondary';
		}
	});
	const label = $derived(value === true ? 'ON' : value === false ? 'OFF' : String(value ?? '-'));
</script>

<span
	class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] leading-tight font-medium {toneClass}"
>
	<span class="size-1.5 rounded-full bg-current" aria-hidden="true"></span>
	{label}
</span>
