import puppeteer, { type Browser } from 'puppeteer-core';
import { afterAll, describe, expect, it } from 'vitest';

import { getDocumentScripts } from '../src/lib/paged/document-scripts.js';

// Uses the installed Chrome, or a running browser such as Browserless
async function getBrowser(): Promise<Browser | undefined> {
	const { BROWSER_WS_ENDPOINT, CI } = process.env;

	if (BROWSER_WS_ENDPOINT) return puppeteer.connect({ browserWSEndpoint: BROWSER_WS_ENDPOINT });

	try {
		return await puppeteer.launch({ channel: 'chrome', args: CI ? ['--no-sandbox'] : [] });
	} catch (error) {
		if (CI) throw error;
	}
}

const browser = await getBrowser();

describe.skipIf(!browser)('page breaks in a browser', () => {
	const rows = Array.from({ length: 60 }, (_, i) => `row-${i + 1}`);

	async function paginate(css: string) {
		const page = await browser!.newPage();
		const scripts = getDocumentScripts(['repeating-header']);

		await page.setContent(
			`<!doctype html>
			<style>
				@page { size: A4; margin: 20mm }
				* { margin: 0; padding: 0 }
				table { width: 100%; border-collapse: collapse }
				td { font: 14px/20px sans-serif }
				${css}
			</style>
			<table>
				<thead><tr><th>Head</th></tr></thead>
				<tbody>${rows.map((row) => `<tr><td>${row}</td></tr>`).join('')}</tbody>
			</table>
			${scripts.map((script) => `<script>${script}</script>`).join('')}`
		);
		await page.waitForFunction(
			(last) =>
				[...document.querySelectorAll('.pagedjs_page td')].some((td) => td.textContent === last),
			{},
			rows.at(-1)
		);

		// What is inside of the visible area of each page
		const pages = await page.evaluate(() =>
			[...document.querySelectorAll('.pagedjs_page')].map((page) => {
				const { right, bottom } = page
					.querySelector('.pagedjs_page_content')!
					.getBoundingClientRect();

				return [...page.querySelectorAll('tr')]
					.filter((row) => {
						const rect = row.getBoundingClientRect();

						return rect.right <= right + 1 && rect.bottom <= bottom + 1;
					})
					.map((row) => row.textContent);
			})
		);

		await page.close();

		return pages;
	}

	// With different heights, the end of the page is at a different place in the row
	it.each([4, 5, 6, 7, 8, 9, 10])(
		'keeps rows with a padding of %i px complete',
		async (padding) => {
			for (const rule of ['', 'tr { break-inside: avoid }']) {
				const pages = await paginate(`td { padding: ${padding}px 0 } ${rule}`);

				expect(pages.length).toBeGreaterThan(1);
				expect(pages.map(([head]) => head)).toEqual(pages.map(() => 'Head'));
				expect(pages.flatMap(([, ...body]) => body)).toEqual(rows);
			}
		}
	);

	afterAll(() => (process.env.BROWSER_WS_ENDPOINT ? browser?.disconnect() : browser?.close()));
});
