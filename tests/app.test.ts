import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { createServer, type AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));

async function getFreePort(): Promise<number> {
	const server = createServer();

	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

	const { port } = server.address() as AddressInfo;

	await new Promise((resolve) => server.close(resolve));

	return port;
}

// The example app, as it runs in production
describe('renderPrintable', () => {
	let app: ChildProcess;
	let origin: string;

	const get = (path: string, user?: string) =>
		fetch(origin + path, { redirect: 'manual', headers: user ? { cookie: `user=${user}` } : {} });

	beforeAll(async () => {
		// Vitest sets this to "test", which would build the app for development
		const env = { ...process.env, NODE_ENV: 'production' };

		await promisify(execFile)(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], {
			cwd: root,
			env
		});

		const port = await getFreePort();

		origin = `http://127.0.0.1:${port}`;
		app = spawn(process.execPath, ['build/index.js'], {
			cwd: root,
			env: { ...env, HOST: '127.0.0.1', PORT: String(port), ORIGIN: origin },
			stdio: ['ignore', 'pipe', 'inherit']
		});

		await new Promise((resolve) => app.stdout!.once('data', resolve));
	});

	afterAll(() => {
		app?.kill();
	});

	it('returns one document with the data of the user', async () => {
		const response = await get('/invoices/1/html', 'alice');
		const html = await response.text();

		expect(response.status).toBe(200);
		expect(html).toContain('Miller &amp; Sons');
		expect(html).toContain('Item 60');

		// Tailwind, both weights of the font, the logo, Paged.js and the repeating header
		expect(html).toContain('.font-bold');
		expect(html.match(/data:font\/woff2;base64,/g)).toHaveLength(2);
		expect(html).toContain('<img src="data:image/png;base64,');
		expect(html.match(/<script>/g)).toHaveLength(2);
	});

	it('returns a document that loads nothing', async () => {
		const html = await (await get('/invoices/1/html', 'alice')).text();
		const withoutScripts = html.replace(/<script>[^]*?<\/script>/g, '');

		expect(withoutScripts).not.toMatch(/<(link|script|iframe)/);
		expect(withoutScripts).not.toMatch(/\s(src|srcset)="(?!data:)/);
		expect(withoutScripts).not.toMatch(/url\(\s*["']?(?!data:|["']?data:)/);
		expect(withoutScripts).not.toContain('@import');
	});

	it('does not contain anything of the rest of the app', async () => {
		expect(await (await get('/invoices/1/html', 'alice')).text()).not.toContain('<nav');
	});

	it('redirects to the login like the page itself', async () => {
		const response = await get('/invoices/1/html');

		expect(response.status).toBe(303);
		expect(response.headers.get('location')).toBe(`${origin}/login`);
	});

	it('does not return the invoice of somebody else', async () => {
		expect((await get('/invoices/1/html', 'bob')).status).toBe(404);
	});
});
