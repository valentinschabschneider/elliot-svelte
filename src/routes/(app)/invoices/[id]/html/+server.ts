import { createPreviewResponse } from '#lib/kit/index.js';

import { renderInvoice } from '../../../../../example/render-invoice.js';

export const GET = async (event) =>
	createPreviewResponse(await renderInvoice(event, event.params.id));
