import { makeUpdateMask } from '@go-wind/admin-core';
import { apiClient } from '#api/client.js';
import { encryptPasswordForTransfer } from '#lib/core/password.js';

export async function fetchUserProfile() {
	return apiClient.userProfileService.GetUser({});
}

export async function updateUserProfile(id: string, values: Record<string, unknown>) {
	return apiClient.userProfileService.UpdateUser({
		id,
		data: values as never,
		updateMask: makeUpdateMask(Object.keys(values)),
	});
}

export async function changePassword(oldPassword: string, newPassword: string) {
	return apiClient.userProfileService.ChangePassword({
		oldPassword: await encryptPasswordForTransfer(oldPassword),
		newPassword: await encryptPasswordForTransfer(newPassword),
	});
}
