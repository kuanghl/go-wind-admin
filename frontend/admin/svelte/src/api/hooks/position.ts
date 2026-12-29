import { makeUpdateMask, type PaginationQuery } from '@go-wind/admin-core';
import { apiClient } from '#api/client.js';
import type { pagination_PagingRequest } from '#api/generated/admin/service/v1/index.js';

export async function fetchListPositions(query: PaginationQuery) {
	return apiClient.positionService.List(query.toRawParams() as unknown as pagination_PagingRequest);
}

export async function createPosition(data: Record<string, unknown>) {
	return apiClient.positionService.Create({ data: data as never });
}

export async function updatePosition(id: string, values: Record<string, unknown>) {
	return apiClient.positionService.Update({
		id,
		data: values as never,
		updateMask: makeUpdateMask(Object.keys(values)),
	});
}

export async function deletePosition(id: string) {
	return apiClient.positionService.Delete({ id });
}
