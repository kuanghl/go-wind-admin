import { tick } from 'svelte';
import { browser } from '$app/env';

export interface ThemeTransitionOrigin {
	x: number;
	y: number;
}

export function runThemeTransition(
	update: () => void,
	origin?: ThemeTransitionOrigin,
): void {
	if (
		!browser ||
		typeof document === 'undefined' ||
		typeof document.startViewTransition !== 'function' ||
		window.matchMedia('(prefers-reduced-motion: reduce)').matches
	) {
		update();
		return;
	}

	const x = origin?.x ?? window.innerWidth / 2;
	const y = origin?.y ?? window.innerHeight / 2;
	const radius = Math.hypot(
		Math.max(x, window.innerWidth - x),
		Math.max(y, window.innerHeight - y),
	);
	const transition = document.startViewTransition(async () => {
		update();
		await tick();
	});
	transition.ready
		.then(() => {
			document.documentElement.animate(
				{
					clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
				},
				{
					duration: 450,
					easing: 'ease-out',
					fill: 'forwards',
					pseudoElement: '::view-transition-new(root)',
				},
			);
		})
		.catch((error) => {
			console.warn('[view-transition] theme reveal animation failed:', error);
		});
	transition.finished.catch((error) => {
		console.warn('[view-transition] theme transition failed:', error);
	});
}
