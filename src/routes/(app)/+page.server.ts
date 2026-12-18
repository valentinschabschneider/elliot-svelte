import { redirect } from '@sveltejs/kit';

import { getInvoices } from '../../example/invoices.js';

export const load = ({ locals }) => {
	if (!locals.user) redirect(303, '/login');

	return { invoices: getInvoices(locals.user) };
};
