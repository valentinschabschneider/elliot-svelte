import { resolve } from '$app/paths';
import type { RequestEvent } from '@sveltejs/kit';

import { renderPrintable } from '#lib/kit/index.js';

/** The preview and the PDF are made of the same HTML. */
export function renderInvoice(event: RequestEvent, id: string): Promise<string> {
	return renderPrintable(event, resolve('/(print)/invoices/[id]/print', { id }));
}
