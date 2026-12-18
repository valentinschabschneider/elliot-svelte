import * as elliot from 'elliot-client';

export interface PrintPdfOptions extends Omit<elliot.PrintPdfOptions, 'injectPolyfill'> {
	/**
	 * Prints without network access, so nothing in the document can reach other addresses.
	 * Turn it off if the HTML does not contain everything it needs. Default: `true`
	 */
	offline?: boolean;
}

export type QueuePdfOptions = PrintPdfOptions & Pick<elliot.QueuePdfOptions, 'callbackUrl'>;

/** Documents of `renderPrintable` contain everything, also Paged.js. */
const addDefaults = <T extends PrintPdfOptions>(options: T) => ({
	...options,
	offline: options.offline ?? true,
	injectPolyfill: false
});

/**
 * Prints a document that contains Paged.js, such as the result of `renderPrintable`.
 * Returns the content of the PDF.
 */
export function printPdf(html: string, options: PrintPdfOptions): Promise<ArrayBuffer> {
	return elliot.printPdf(html, addDefaults(options));
}

/**
 * Adds a document that contains Paged.js to the queue of Elliot. Returns the id of the job
 * without waiting for the PDF.
 */
export function queuePdf(html: string, options: QueuePdfOptions): Promise<string> {
	return elliot.queuePdf(html, addDefaults(options));
}
