import { ELLIOT_API_KEY, ELLIOT_URL } from '$app/env/private';

import { printPdf } from '#lib/api/index.js';

import { renderInvoice } from '../../../../../example/render-invoice.js';

export const GET = async (event) => {
	const pdf = await printPdf(await renderInvoice(event, event.params.id), {
		url: ELLIOT_URL,
		apiKey: ELLIOT_API_KEY
	});

	return new Response(pdf, {
		headers: {
			'content-type': 'application/pdf',
			'content-disposition': `inline; filename="invoice-${event.params.id}.pdf"`
		}
	});
};
