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
		error(
			response.status >= 400 ? response.status : 500,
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
