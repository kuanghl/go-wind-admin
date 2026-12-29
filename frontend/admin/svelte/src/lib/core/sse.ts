import { SSEClient } from '@go-wind/admin-core';
import { env } from './env';
import { auth } from './auth.svelte';

let client: SSEClient | null = null;

function buildHeaders(): Record<string, string> {
	return auth.accessToken ? { Authorization: `Bearer ${auth.accessToken}` } : {};
}

function buildUrl(): string {
	const userId = auth.userInfo?.id;
	if (!userId) return env.sseUrl;
	const separator = env.sseUrl.includes('?') ? '&' : '?';
	return `${env.sseUrl}${separator}stream=${encodeURIComponent(String(userId))}`;
}

export function connectSse(): void {
	if (!auth.accessToken || !auth.userInfo?.id) return;
	disconnectSse();
	client = new SSEClient({
		url: buildUrl(),
		headers: buildHeaders(),
		transport: 'fetch-event-source',
	});
	const error = client.connect();
	if (error) {
		console.error('[SSE] connect failed:', error);
	}
}

export function reconnectSse(): void {
	if (!client) return;
	client.setHeaders(buildHeaders());
	client.reconnect(buildUrl());
}

export function disconnectSse(): void {
	if (!client) return;
	client.close();
	client = null;
}

export function getSseClient(): SSEClient | null {
	return client;
}
