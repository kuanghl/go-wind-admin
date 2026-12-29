import { browser } from '$app/env';
import { env } from '#lib/core/env.js';

const STORAGE_KEY = `${env.namespace}:svelte:lock`;

export const lockState = $state<{ locked: boolean; password: string }>({
	locked: false,
	password: '',
});

function persist(): void {
	if (!browser) return;
	try {
		if (lockState.locked && lockState.password) {
			sessionStorage.setItem(
				STORAGE_KEY,
				JSON.stringify({ locked: true, password: lockState.password }),
			);
		} else {
			sessionStorage.removeItem(STORAGE_KEY);
		}
	} catch (error) {
		console.warn('[lock] persist failed:', error);
	}
}

export function initLock(): void {
	if (!browser) return;
	try {
		const raw = sessionStorage.getItem(STORAGE_KEY);
		if (!raw) return;
		const stored = JSON.parse(raw) as { locked?: boolean; password?: string };
		if (stored.locked && stored.password) {
			lockState.locked = true;
			lockState.password = stored.password;
		}
	} catch (error) {
		console.warn('[lock] load failed:', error);
	}
}

export function lockScreen(password: string): void {
	lockState.password = password;
	lockState.locked = true;
	persist();
}

export function unlockScreen(): void {
	lockState.locked = false;
	lockState.password = '';
	persist();
}
