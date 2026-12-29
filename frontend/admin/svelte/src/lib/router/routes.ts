import type { AppRoute } from './types';
import ai from './modules/ai';
import bi from './modules/bi';
import dashboard from './modules/dashboard';
import inbox from './modules/inbox';
import internalMessage from './modules/internal-message';
import log from './modules/log';
import notification from './modules/notification';
import opm from './modules/opm';
import permission from './modules/permission';
import profile from './modules/profile';
import system from './modules/system';
import tenant from './modules/tenant';
import workflow from './modules/workflow';

export const businessRoutes: AppRoute[] = [
	...ai,
	...bi,
	...dashboard,
	...inbox,
	...internalMessage,
	...log,
	...notification,
	...opm,
	...permission,
	...profile,
	...system,
	...tenant,
	...workflow,
];
