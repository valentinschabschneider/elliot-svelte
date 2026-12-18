import { resolve } from '$app/paths';

import { renderPrintable } from '#lib/kit/index.js';

export const GET = async (event) => {
	const path = resolve('/(print)/invoices/[id]/print', { id: event.params.id });

	return new Response(await renderPrintable(event, path), {
		headers: { 'content-type': 'text/html; charset=utf-8' }
	});
};
