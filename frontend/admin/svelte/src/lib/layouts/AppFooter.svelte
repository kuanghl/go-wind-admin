<script lang="ts">
	import { preferences } from '#lib/core/preferences.svelte.js';

	function safeUrl(value: string): string | undefined {
		const trimmed = value.trim();
		return /^https?:\/\//i.test(trimmed) ? trimmed : undefined;
	}

	const companyHref = $derived(safeUrl(preferences.copyrightCompanySiteLink));
	const icpHref = $derived(safeUrl(preferences.copyrightIcpLink));
</script>

{#if preferences.copyrightEnable}
	<footer
		class="shrink-0 border-t border-sidebar-border bg-card px-4 py-2.5 text-center text-xs text-gowind-secondary"
	>
		<span>© {preferences.copyrightDate}</span>
		{#if companyHref}
			<a
				href={companyHref}
				target="_blank"
				rel="noopener noreferrer"
				class="ml-1 transition-colors duration-150 ease-out hover:text-gowind-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
			>
				{preferences.copyrightCompanyName}
			</a>
		{:else}
			<span class="ml-1">{preferences.copyrightCompanyName}</span>
		{/if}
		{#if preferences.copyrightIcp}
			{#if icpHref}
				<a
					href={icpHref}
					target="_blank"
					rel="noopener noreferrer"
					class="ml-2 transition-colors duration-150 ease-out hover:text-gowind-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
				>
					{preferences.copyrightIcp}
				</a>
			{:else}
				<span class="ml-2">{preferences.copyrightIcp}</span>
			{/if}
		{/if}
	</footer>
{/if}
