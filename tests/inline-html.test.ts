import { describe, expect, it, vi } from 'vitest';

import { AssetLoader } from '../src/lib/kit/asset-loader.js';
import { inlineHtml } from '../src/lib/kit/inline-html.js';

const files: Record<string, [type: string, content: string]> = {
	'/css/main.css': ['text/css', '@import "other.css" screen;a{background:url(../img/a.png)}'],
	'/css/other.css': ['text/css', "@import url('main.css');b{src:url( 'font.woff2' )}"],
	'/css/font.woff2': ['font/woff2', 'font'],
	'/img/a.png': ['image/png', 'a'],
	'/img/b.png': ['image/png', 'b'],
	'/code.js': ['text/javascript', 'const end = "</script>"']
};

const fetchFile = vi.fn(async (input: string | URL | Request) => {
	const file = files[new URL(String(input)).pathname];

	return file
		? new Response(file[1], { headers: { 'content-type': file[0] } })
		: new Response('', { status: 404 });
});

const base64 = (text: string) => Buffer.from(text).toString('base64');

const pngA = `data:image/png;base64,${base64('a')}`;
const pngB = `data:image/png;base64,${base64('b')}`;

const pageUrl = new URL('http://app.test/print/1');

async function inline(body: string, head = '', allowedOrigins: string[] = []): Promise<string> {
	const loader = new AssetLoader({ fetch: fetchFile, url: pageUrl }, allowedOrigins);
	const html = await inlineHtml(
		`<!doctype html><html><head>${head}</head><body>${body}</body></html>`,
		pageUrl,
		loader
	);

	// Paged.js is in every document
	return html.replace(/<script>\/?[^]*?<\/script>(?=<\/head>)/, '[paged]');
}

const page = (body: string, head = '') =>
	`<!doctype html><html><head>${head}[paged]</head><body>${body}</body></html>`;

describe('inlineHtml', () => {
	it('leaves everything that is already part of the document as it is', async () => {
		const body = `<p CLASS=x>A &amp; B</p><img src="${pngA}"><svg><use href="#a"/></svg>`;

		expect(await inline(body, '<title>T</title>')).toBe(page(body, '<title>T</title>'));
	});

	it('includes stylesheets with everything they load', async () => {
		expect(await inline('', '<link rel="stylesheet" href="/css/main.css" media="print">')).toBe(
			page(
				'',
				'<style media="print">' +
					`@media screen{b{src:url("data:font/woff2;base64,${base64('font')}")}}` +
					`a{background:url("${pngA}")}</style>`
			)
		);
	});

	it('includes files of style elements and attributes', async () => {
		expect(
			await inline(
				`<p style="color:red;background:url('/img/a.png')"></p>`,
				'<style>a>b{background:url(/img/b.png)}</style>'
			)
		).toBe(
			page(
				`<p style="color:red;background:url(&quot;${pngA}&quot;)"></p>`,
				`<style>a>b{background:url("${pngB}")}</style>`
			)
		);
	});

	it('only replaces real addresses in CSS', async () => {
		const css =
			'/* url(/no.png) */a{content:"url(/no.png)"}b{filter:url(#blur)}c{src:url(data:x,y)}';

		expect(await inline('', `<style>${css}</style>`)).toBe(page('', `<style>${css}</style>`));
	});

	it('keeps the conditions of imports', async () => {
		expect(
			await inline(
				'',
				'<style>@import "/css/font.woff2" layer(base) supports(display: grid) print;</style>'
			)
		).toBe(page('', '<style>@layer base{@supports (display: grid){@media print{font}}}</style>'));
	});

	it('includes the largest version of an image and loads it immediately', async () => {
		expect(
			await inline(
				'<picture><source srcset="/no.avif"><img loading="lazy" src="/no.png" srcset="/img/a.png 100w, /img/b.png 200w"></picture>'
			)
		).toBe(page(`<picture><img   srcset="${pngB} 200w"></picture>`));
	});

	it('removes scripts, links and policies, but keeps scripts with the keep attribute', async () => {
		expect(
			await inline(
				'<script>a()</script><noscript>x</noscript>',
				'<meta http-equiv="content-security-policy" content="default-src none">' +
					'<link rel="modulepreload" href="/no.js"><link rel="stylesheet" href="/no.css" disabled>' +
					'<script src="/no.js"></script><script keep>b()</script><script keep src="/code.js"></script>'
			)
		).toBe(page('', '<script keep>b()</script><script keep>const end = "<\\/script>"</script>'));
	});

	it('makes links absolute', async () => {
		expect(
			await inline('<a href="#x"></a><a href="2?a=1&amp;b=2"></a>', '<base href="/other/">')
		).toBe(page('<a href="#x"></a><a href="http://app.test/other/2?a=1&amp;b=2"></a>'));
	});

	it('adds the handlers the page asks for', async () => {
		const handlers = '<meta name="elliot-svelte:handlers" content="repeating-header">';
		const load = (head: string) =>
			inlineHtml(
				`<html><head>${head}</head></html>`,
				pageUrl,
				new AssetLoader({ fetch: fetchFile, url: pageUrl }, [])
			);

		expect((await load('')).match(/<script>/g)).toHaveLength(1);
		expect((await load(handlers)).match(/<script>/g)).toHaveLength(2);
		expect(await load(handlers)).not.toContain('elliot-svelte:handlers');
	});

	it('loads every file once', async () => {
		fetchFile.mockClear();
		await inline('<img src="/img/a.png"><img src="/img/a.png#x">');

		expect(fetchFile).toHaveBeenCalledTimes(1);
	});

	it('only loads from other hosts that are allowed', async () => {
		const image = '<img src="http://cdn.test/img/a.png">';

		await expect(inline(image)).rejects.toThrow('Add "http://cdn.test" to allowedOrigins');
		expect(await inline(image, '', ['http://cdn.test'])).toBe(page(`<img src="${pngA}">`));
	});

	it.each([
		['<img src="/missing.png">', 'Could not load http://app.test/missing.png: 404'],
		['<iframe src="/x"></iframe>', "<iframe> can't be part of a printable document"],
		['<svg><use href="/icons.svg#a"/></svg>', '<use> can only show symbols of the same document']
	])('fails for %s', async (body, message) => {
		await expect(inline(body)).rejects.toThrow(message);
	});
});
