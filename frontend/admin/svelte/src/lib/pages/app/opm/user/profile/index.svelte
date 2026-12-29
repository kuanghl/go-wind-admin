<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { auth, loadUserContext } from '#lib/core/auth.svelte.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { changePassword, updateUserProfile } from '#api/hooks/user-profile.js';
	import MfaManagement from '#lib/components/profile/MfaManagement.svelte';
	import MySessions from '#lib/components/profile/MySessions.svelte';

	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	const tu = (key: string) => t(`pages.user.profile.${key}`);

	let realname = $state('');
	let nickname = $state('');
	let email = $state('');
	let mobile = $state('');
	let description = $state('');
	let saving = $state(false);

	let oldPassword = $state('');
	let newPassword = $state('');
	let confirmPassword = $state('');
	let changingPassword = $state(false);

	const user = $derived(auth.userInfo);
	const roleNames = $derived((user?.roleNames ?? user?.roles ?? []).join(', '));

	function fillFromUser(): void {
		realname = user?.realname ?? '';
		nickname = user?.nickname ?? '';
		email = user?.email ?? '';
		mobile = user?.mobile ?? '';
		description = user?.description ?? '';
	}

	onMount(() => {
		fillFromUser();
	});

	async function saveProfile(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (saving || !user?.id) return;
		saving = true;
		try {
			await updateUserProfile(user.id, { realname, nickname, email, mobile, description });
			await loadUserContext();
			toast.success(tc('actions.operationSuccess'));
		} catch (error) {
			console.error('[Profile] update failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			saving = false;
		}
	}

	async function submitPassword(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (changingPassword) return;
		if (!oldPassword || !newPassword) {
			toast.error(tu('field.passwordRequired'));
			return;
		}
		if (newPassword !== confirmPassword) {
			toast.error(tu('field.passwordMismatch'));
			return;
		}
		changingPassword = true;
		try {
			await changePassword(oldPassword, newPassword);
			toast.success(tc('actions.operationSuccess'));
			oldPassword = '';
			newPassword = '';
			confirmPassword = '';
		} catch (error) {
			console.error('[Profile] change password failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			changingPassword = false;
		}
	}
</script>

<div class="flex flex-col gap-4">
	<div class="grid gap-4 xl:grid-cols-3">
	<div class="rounded-xl border bg-card p-5 shadow-card xl:col-span-1">
		<div class="flex items-center gap-3">
			<span class="flex size-12 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary">
				{(user?.nickname || user?.username || 'U').slice(0, 1).toUpperCase()}
			</span>
			<div class="min-w-0">
				<div class="truncate text-base font-semibold text-gowind-primary">{user?.username ?? ''}</div>
				<div class="truncate text-xs text-gowind-secondary">{user?.nickname || user?.realname || ''}</div>
			</div>
		</div>
		<dl class="mt-4 flex flex-col gap-2 text-sm">
			<div class="flex justify-between gap-2">
				<dt class="text-gowind-secondary">{tu('info.roleNames')}</dt>
				<dd class="truncate text-right text-gowind-regular">{roleNames || '—'}</dd>
			</div>
			<div class="flex justify-between gap-2">
				<dt class="text-gowind-secondary">{tu('info.tenantName')}</dt>
				<dd class="truncate text-right text-gowind-regular">{user?.tenantName || '—'}</dd>
			</div>
			<div class="flex justify-between gap-2">
				<dt class="text-gowind-secondary">{tu('info.lastLoginAt')}</dt>
				<dd class="truncate text-right text-gowind-regular">{user?.lastLoginAt || '—'}</dd>
			</div>
		</dl>
	</div>

	<div class="flex flex-col gap-4 xl:col-span-2">
		<form class="rounded-xl border bg-card p-5 shadow-card" onsubmit={saveProfile}>
			<h2 class="text-sm font-semibold text-gowind-primary">{tu('tab.basicSettings')}</h2>
			<div class="mt-4 grid gap-4 sm:grid-cols-2">
				<div class="flex flex-col gap-1.5">
					<Label for="profile-realname">{tu('field.realname')}</Label>
					<Input id="profile-realname" bind:value={realname} />
				</div>
				<div class="flex flex-col gap-1.5">
					<Label for="profile-nickname">{tu('field.nickname')}</Label>
					<Input id="profile-nickname" bind:value={nickname} />
				</div>
				<div class="flex flex-col gap-1.5">
					<Label for="profile-email">{tu('field.email')}</Label>
					<Input id="profile-email" type="email" bind:value={email} />
				</div>
				<div class="flex flex-col gap-1.5">
					<Label for="profile-mobile">{tu('field.mobile')}</Label>
					<Input id="profile-mobile" bind:value={mobile} />
				</div>
				<div class="flex flex-col gap-1.5 sm:col-span-2">
					<Label for="profile-description">{tu('field.description')}</Label>
					<Input id="profile-description" bind:value={description} />
				</div>
			</div>
			<div class="mt-4 flex justify-end">
				<Button type="submit" disabled={saving}>{tc('actions.save')}</Button>
			</div>
		</form>

		<form class="rounded-xl border bg-card p-5 shadow-card" onsubmit={submitPassword}>
			<h2 class="text-sm font-semibold text-gowind-primary">{tu('tab.editPassword')}</h2>
			<div class="mt-4 grid gap-4 sm:grid-cols-3">
				<div class="flex flex-col gap-1.5">
					<Label for="old-password">{tu('field.oldPassword')}</Label>
					<Input id="old-password" type="password" autocomplete="current-password" bind:value={oldPassword} />
				</div>
				<div class="flex flex-col gap-1.5">
					<Label for="new-password">{tu('field.newPassword')}</Label>
					<Input id="new-password" type="password" autocomplete="new-password" bind:value={newPassword} />
				</div>
				<div class="flex flex-col gap-1.5">
					<Label for="confirm-password">{tu('field.confirmPassword')}</Label>
					<Input id="confirm-password" type="password" autocomplete="new-password" bind:value={confirmPassword} />
				</div>
			</div>
			<div class="mt-4 flex justify-end">
				<Button type="submit" variant="outline" disabled={changingPassword}>
					{tu('tab.editPassword')}
				</Button>
			</div>
		</form>
	</div>
	</div>

	<MfaManagement />
	<MySessions />
</div>
