export interface PrintPdfOptions {
	/** Address of Elliot, such as `https://elliot.example.com`. */
	url: string | URL;
	/** Only use it on the server, everybody who has it can print. */
	apiKey: string;
	/**
	 * Prints without network access, so nothing in the document can reach other addresses.
	 * Turn it off if the HTML does not contain everything it needs. Default: `true`
	 */
	offline?: boolean;
	/** From 1 (best quality) to 5 (smallest file). Not compressed by default. */
	compressionLevel?: 0 | 1 | 2 | 3 | 4 | 5;
	/** How long Elliot can take to print, in milliseconds. Elliot has a limit of its own. */
	timeout?: number;
	/** Stops waiting for the PDF. */
	signal?: AbortSignal;
}

/** Elliot answered, but not with a PDF. */
export class ElliotError extends Error {
	override readonly name = 'ElliotError';

	constructor(
		message: string,
		/** Status code of the response */
		readonly status: number
	) {
		super(message);
	}
}

/** Errors of Elliot are JSON, but a proxy in front of it can answer with anything. */
async function getErrorMessage(response: Response): Promise<string> {
	const text = await response.text();

	try {
		const { message } = JSON.parse(text);

		if (message) return [message].flat().join(', ');
	} catch {
		// Not from Elliot
	}

	return response.statusText || 'Unknown error';
}

/**
 * Prints a document that contains Paged.js, such as the result of `renderPrintable`.
 * Returns the content of the PDF.
 */
export async function printPdf(
	html: string,
	{ url, apiKey, offline = true, compressionLevel, timeout, signal }: PrintPdfOptions
): Promise<ArrayBuffer> {
	const endpoint = new URL(`${String(url).replace(/\/+$/, '')}/print/now`);

	endpoint.searchParams.set('outputType', 'pdf');
	// Paged.js is already part of the document
	endpoint.searchParams.set('injectPolyfill', 'false');
	endpoint.searchParams.set('offline', String(offline));

	if (compressionLevel) endpoint.searchParams.set('compressionLevel', String(compressionLevel));
	if (timeout) endpoint.searchParams.set('timeout', String(timeout));

	const response = await fetch(endpoint, {
		method: 'POST',
		headers: { 'content-type': 'text/html; charset=utf-8', 'x-api-key': apiKey },
		body: html,
		// Would send the document and the key to another address
		redirect: 'error',
		signal
	});

	if (!response.ok) {
		throw new ElliotError(
			`Elliot could not print the document: ${await getErrorMessage(response)} (${response.status})`,
			response.status
		);
	}

	if (!response.headers.get('content-type')?.startsWith('application/pdf')) {
		await response.body?.cancel();

		throw new ElliotError(`${endpoint.origin} did not answer with a PDF.`, response.status);
	}

	return response.arrayBuffer();
}
