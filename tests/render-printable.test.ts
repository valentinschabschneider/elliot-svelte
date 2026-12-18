import { isRedirect } from '@sveltejs/kit';
import { expect, it } from 'vitest';

import { renderPrintable } from '../src/lib/kit/index.js';

const render = (response: Response, path = '/print') =>
	renderPrintable({ url: new URL('http://app.test/'), fetch: async () => response }, path);

const page = (content: string) =>
	new Response(`<html><head></head><body>${content}</body></html>`, {
		headers: { 'content-type': 'text/html' }
	});

it('passes on the redirect to a login on another host', async () => {
	const error = await render(
		new Response(null, { status: 302, headers: { location: 'https://login.test/?to=app' } })
	).catch((error) => error);

	expect(isRedirect(error)).toBe(true);
	expect(error).toMatchObject({ status: 303, location: 'https://login.test/?to=app' });
});

it('only renders pages of the app', async () => {
	await expect(render(page(''), '//other.test/print')).rejects.toThrow(
		'Only pages of this app can be rendered'
	);
});

it('explains that client-side rendering has to be off', async () => {
	await expect(render(page('<script>{ __sveltekit_1 = {} }</script>'))).rejects.toThrow(
		'export const csr = false'
	);
});
