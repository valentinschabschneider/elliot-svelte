import { redirect } from '@sveltejs/kit';

export const actions = {
	default: async ({ cookies, request }) => {
		cookies.set('user', String((await request.formData()).get('user')), { path: '/' });

		redirect(303, '/');
	}
};
