<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';

	type RefItem = { id?: string; name?: string; code?: string };
	interface FieldPermissionEntry {
		resource?: string;
		hiddenFields?: string[];
	}

	const FIELD_RESOURCES: Array<{ resource: string; fields: string[] }> = [
		{
			resource: 'User',
			fields: ['email', 'mobile', 'telephone', 'address', 'region', 'lastLoginAt', 'lastLoginIp'],
		},
		{ resource: 'Role', fields: ['permissions'] },
	];

	let {
		values,
		permissions,
		orgUnits,
	}: {
		values: Record<string, any>;
		permissions: RefItem[];
		orgUnits: RefItem[];
	} = $props();

	const tc = (key: string) => t(key, undefined, { ns: 'common' });

	let capIds = $state<string[] | null>(null);
	let capLoading = $state(false);
	let capKey = '';

	const visiblePermissions = $derived(
		capIds ? permissions.filter((perm) => capIds!.includes(String(perm.id))) : permissions,
	);

	$effect(() => {
		const pid = String(values.parentId ?? '');
		if (pid === capKey) return;
		capKey = pid;
		void loadParentCap(pid);
	});

	async function loadParentCap(pid: string): Promise<void> {
		if (!pid || pid === '0') {
			capIds = null;
			return;
		}
		capLoading = true;
		try {
			const parent = await apiClient.roleService.Get({ id: pid });
			const cap = (parent.permissions ?? []).filter(
				(item): item is string => typeof item === 'string',
			);
			capIds = cap;
			if (Array.isArray(values.permissions)) {
				const allowed = new Set(cap);
				values.permissions = values.permissions.filter(
					(id: unknown) => typeof id === 'string' && allowed.has(id),
				);
			}
		} catch (error) {
			console.error('[Role] load parent permission cap failed:', error);
			capIds = null;
			toast.error(getErrorMsg(error));
		} finally {
			capLoading = false;
		}
	}

	function toggleArrayValue(
		formValues: Record<string, any>,
		key: string,
		id: string,
		checked: boolean,
	): void {
		const current: string[] = Array.isArray(formValues[key]) ? [...formValues[key]] : [];
		formValues[key] = checked
			? Array.from(new Set([...current, id]))
			: current.filter((item) => item !== id);
	}

	function isFieldHiddenInForm(
		formValues: Record<string, any>,
		resource: string,
		field: string,
	): boolean {
		const list = (formValues.fieldPermissions ?? []) as FieldPermissionEntry[];
		const item = list.find((entry) => entry.resource === resource);
		return (item?.hiddenFields ?? []).includes(field);
	}

	function toggleFieldPermission(
		formValues: Record<string, any>,
		resource: string,
		field: string,
		checked: boolean,
	): void {
		const list: FieldPermissionEntry[] = Array.isArray(formValues.fieldPermissions)
			? formValues.fieldPermissions.map((entry: FieldPermissionEntry) => ({
					resource: entry.resource ?? '',
					hiddenFields: [...(entry.hiddenFields ?? [])],
				}))
			: [];
		let item = list.find((entry) => entry.resource === resource);
		if (!item) {
			item = { resource, hiddenFields: [] };
			list.push(item);
		}
		const hidden = new Set(item.hiddenFields ?? []);
		if (checked) hidden.add(field);
		else hidden.delete(field);
		item.hiddenFields = [...hidden];
		formValues.fieldPermissions = list;
	}
</script>

<div class="flex flex-col gap-4 border-t pt-4">
	<div>
		<div class="mb-2 flex items-center justify-between gap-2">
			<span class="text-xs font-medium text-gowind-secondary">{tf('permissions')}</span>
			{#if capLoading}
				<span class="text-xs text-gowind-secondary">{tc('crud.loading')}</span>
			{/if}
		</div>
		{#if capIds !== null}
			<div class="mb-2 rounded-md border border-dashed border-primary/40 bg-primary/5 px-2 py-1.5 text-xs text-gowind-secondary">
				{t('pages.role.permCapHint')}
			</div>
		{/if}
		<div class="grid max-h-44 gap-1 overflow-y-auto rounded-md border p-2 sm:grid-cols-2">
			{#if visiblePermissions.length === 0}
				<div class="text-xs text-gowind-secondary">{tc('crud.noData')}</div>
			{/if}
			{#each visiblePermissions as perm (perm.id)}
				<label class="flex items-center gap-2 text-xs text-gowind-regular">
					<input
						type="checkbox"
						checked={Array.isArray(values.permissions) && values.permissions.includes(String(perm.id))}
						onchange={(event) =>
							toggleArrayValue(
								values,
								'permissions',
								String(perm.id),
								(event.currentTarget as HTMLInputElement).checked,
							)}
					/>
					<span class="truncate">{perm.name || perm.code || perm.id}</span>
				</label>
			{/each}
		</div>
	</div>

	{#if values.dataScope === 'SELECTED_UNITS'}
		<div>
			<div class="mb-2 text-xs font-medium text-gowind-secondary">{tf('orgUnits')}</div>
			<div class="grid max-h-40 gap-1 overflow-y-auto rounded-md border p-2 sm:grid-cols-2">
				{#each orgUnits as unit (unit.id)}
					<label class="flex items-center gap-2 text-xs text-gowind-regular">
						<input
							type="checkbox"
							checked={Array.isArray(values.orgUnits) && values.orgUnits.includes(String(unit.id))}
							onchange={(event) =>
								toggleArrayValue(
									values,
									'orgUnits',
									String(unit.id),
									(event.currentTarget as HTMLInputElement).checked,
								)}
						/>
						<span class="truncate">{unit.name || unit.id}</span>
					</label>
				{/each}
			</div>
		</div>
	{/if}

	<div>
		<div class="mb-2 text-xs font-medium text-gowind-secondary">{tf('fieldPermissions')}</div>
		<div class="flex flex-col gap-3">
			{#each FIELD_RESOURCES as resource (resource.resource)}
				<div class="rounded-md border p-2">
					<div class="mb-1 text-xs font-medium text-gowind-regular">{resource.resource}</div>
					<div class="flex flex-wrap gap-3">
						{#each resource.fields as field (field)}
							<label class="flex items-center gap-1.5 text-xs text-gowind-regular">
								<input
									type="checkbox"
									checked={isFieldHiddenInForm(values, resource.resource, field)}
									onchange={(event) =>
										toggleFieldPermission(
											values,
											resource.resource,
											field,
											(event.currentTarget as HTMLInputElement).checked,
										)}
								/>
								<span>{tf(field)}</span>
							</label>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	</div>
</div>
