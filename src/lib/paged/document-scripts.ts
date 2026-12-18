import { pagedJs, repeatingHeader } from './inline-scripts.js';

const handlers = { 'repeating-header': repeatingHeader };

export type HandlerName = keyof typeof handlers;

export function isHandlerName(name: string): name is HandlerName {
	return Object.hasOwn(handlers, name);
}

/**
 * The scripts that paginate a finished HTML document, in the order they have to run.
 * Paged.js starts by itself when the document has been parsed.
 */
export function getDocumentScripts(names: HandlerName[]): string[] {
	return [pagedJs, ...names.map((name) => handlers[name])];
}
