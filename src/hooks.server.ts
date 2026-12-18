import type { Handle } from '@sveltejs/kit/hooks';

export const handle: Handle = ({ event, resolve }) => {
	// Stands for the login of a real app
	event.locals.user = event.cookies.get('user');

	return resolve(event);
};
