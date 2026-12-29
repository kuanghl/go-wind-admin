export interface DrawerCloseGuard {
	readonly dirty: boolean;
	readonly confirmOpen: boolean;
	setDirty(value: boolean): void;
	markClean(): void;
	requestClose(performClose: () => void): void;
	confirmDiscard(): void;
	cancelDiscard(): void;
}

/**
 * 表单抽屉关闭守卫（docs/form_drawer_close_guard.md）：
 * 遮罩 / ESC / X / 取消 四条关闭路径统一走 requestClose；
 * 脏数据弹确认，确认放弃后才执行真正的关闭动作。
 */
export function createDrawerCloseGuard(): DrawerCloseGuard {
	let dirty = $state(false);
	let confirmOpen = $state(false);
	let pending: (() => void) | null = null;

	return {
		get dirty() {
			return dirty;
		},
		get confirmOpen() {
			return confirmOpen;
		},
		setDirty(value: boolean) {
			dirty = value;
		},
		markClean() {
			dirty = false;
			confirmOpen = false;
			pending = null;
		},
		requestClose(performClose: () => void) {
			if (!dirty) {
				performClose();
				return;
			}
			pending = performClose;
			confirmOpen = true;
		},
		confirmDiscard() {
			const action = pending;
			pending = null;
			confirmOpen = false;
			dirty = false;
			action?.();
		},
		cancelDiscard() {
			confirmOpen = false;
			pending = null;
		},
	};
}
