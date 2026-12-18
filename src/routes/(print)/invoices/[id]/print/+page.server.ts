import { error, redirect } from '@sveltejs/kit';

import { getInvoice } from '../../../../../example/invoices.js';

export const load = ({ locals, params }) => {
	if (!locals.user) redirect(303, '/login');

	return { invoice: getInvoice(locals.user, params.id) ?? error(404, 'Invoice not found') };
};
