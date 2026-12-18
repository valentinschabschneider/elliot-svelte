import { readPdf, requestPrint, type PrintOptions } from './request.js';

export type PrintPdfOptions = PrintOptions;

/**
 * Prints a document that contains Paged.js, such as the result of `renderPrintable`.
 * Returns the content of the PDF.
 */
export async function printPdf(html: string, options: PrintPdfOptions): Promise<ArrayBuffer> {
	return readPdf(await requestPrint('/print/now', html, options));
}
