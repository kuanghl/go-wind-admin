import { apiClient } from '#api/client.js';

export async function fetchNavigation() {
	return apiClient.adminPortalService.GetNavigation({});
}

export async function fetchMyPermissionCode() {
	return apiClient.adminPortalService.GetMyPermissionCode({});
}
