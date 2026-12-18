import { error, redirect, type RequestEvent } from '@sveltejs/kit';

import { AssetLoader } from './asset-loader.js';
import { inlineHtml } from './inline-html.js';

export interface RenderPrintableOptions {
	/**
	 * Other hosts that styles, images and fonts can be loaded from, for example
	 * `https://fonts.googleapis.com`.
	 */
	allowedOrigins?: string[];
}

/**
 * The message that a `load` function on the server has passed to `error`. The error page does not
 * have it in a fixed place, so this asks for the data of the page, like the router of SvelteKit.
 */
async function getErrorMessage(
	{ fetch }: Pick<RequestEvent, 'fetch'>,
	{ origin, pathname, search }: URL,
	status: number
): Promise<string | undefined> {
	// Unexpected errors have no message of their own, and would be logged again
	if (status === 500) return;

	try {
		const response = await fetch(`${origin}${pathname.replace(/\/$/, '')}/__data.json${search}`, {
			redirect: 'manual'
		});
		// Streamed data follows in more lines
		const { nodes } = JSON.parse((await response.text()).split('\n')[0]);
		const node = nodes.find((node: { type?: string } | null) => node?.type === 'error');

		// SvelteKit 2 has the status next to the error, SvelteKit 3 inside of it
		if ((node.status ?? node.error.status) === status) return node.error.message;
	} catch {
		// The error is not from a `load` function on the server
	}
}

/**
 * Renders a page of this app to one HTML string that contains everything it needs, to
 * show it as a preview or to print it with Elliot.
 *
 * The page is loaded with the session of the current request. If it redirects or fails,
 * for example because the user is not logged in, this does the same.
 */
export async function renderPrintable(
	event: Pick<RequestEvent, 'fetch' | 'url'>,
	path: string,
	{ allowedOrigins = [] }: RenderPrintableOptions = {}
): Promise<string> {
	const url = new URL(path, event.url);

	if (url.origin !== event.url.origin) {
		throw new Error(`Only pages of this app can be rendered, not ${url.href}.`);
	}

	const response = await event.fetch(url, {
		redirect: 'manual',
		headers: { accept: 'text/html' }
	});
	const location = response.headers.get('location');

	if (response.status >= 300 && response.status < 400 && location) {
		// The page has already decided that this redirect is fine, for example to an external login
		redirect(303, new URL(location, url).href, { external: true });
	}

	if (response.status !== 200) {
		const status = response.status >= 400 ? response.status : 500;

		error(
			status,
			(await getErrorMessage(event, url, status)) ??
				`Could not render ${url.pathname}: ${response.status}`
		);
	}

	if (!response.headers.get('content-type')?.startsWith('text/html')) {
		throw new Error(`${url.pathname} is not an HTML page.`);
	}

	const html = await response.text();

	if (/<script[^>]*>[^<]*__sveltekit_/.test(html)) {
		throw new Error(
			`Client-side rendering is on for ${url.pathname}. Add "export const csr = false" to its +page.js or +layout.js.`
		);
	}

	return inlineHtml(html, url, new AssetLoader(event, allowedOrigins));
}
