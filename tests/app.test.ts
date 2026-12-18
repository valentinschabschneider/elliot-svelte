import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { createServer, type AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { FakeElliot } from './fake-elliot.js';

const root = fileURLToPath(new URL('..', import.meta.url));

async function getFreePort(): Promise<number> {
	const server = createServer();

	await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

	const { port } = server.address() as AddressInfo;

	await new Promise((resolve) => server.close(resolve));

	return port;
}

// The example app, as it runs in production
describe('example app', () => {
	const elliot = new FakeElliot();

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

		await elliot.start();

		const port = await getFreePort();

		origin = `http://127.0.0.1:${port}`;
		app = spawn(process.execPath, ['build/index.js'], {
			cwd: root,
			env: {
				...env,
				HOST: '127.0.0.1',
				PORT: String(port),
				ORIGIN: origin,
				ELLIOT_URL: elliot.url,
				ELLIOT_API_KEY: 'key'
			},
			stdio: ['ignore', 'pipe', 'inherit']
		});

		await new Promise((resolve) => app.stdout!.once('data', resolve));
	});

	afterAll(() => {
		app?.kill();
		elliot.stop();
	});

	it('returns one document with the data of the user', async () => {
		const response = await get('/invoices/1/html', 'alice');
		const html = await response.text();

		expect(response.status).toBe(200);
		expect(html).toContain('Miller &amp; Sons');
		expect(html).toContain('0887060');

		// Tailwind, both weights of the font with both character sets, the logo, Paged.js and the repeating header
		expect(html).toContain('.font-bold');
		expect(html.match(/data:font\/woff2;base64,/g)).toHaveLength(4);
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
		for (const path of ['/invoices/1/html', '/invoices/1/pdf']) {
			const response = await get(path, 'bob');

			expect(response.status).toBe(404);
			expect(await response.text()).toContain('Invoice not found');
		}

		expect(elliot.requests).toHaveLength(0);
	});

	it('keeps the preview away from the app', async () => {
		const policy = (await get('/invoices/1/html', 'alice')).headers.get('content-security-policy');

		expect(policy).toContain("default-src 'none'");
		expect(policy).toContain('sandbox allow-scripts');
		expect(await (await get('/', 'alice')).text()).toMatch(
			/<iframe[^>]* src="[^"]*\/invoices\/1\/html"[^>]* sandbox="allow-scripts"/
		);
	});

	it('prints the same document that the preview shows', async () => {
		const response = await get('/invoices/1/pdf', 'alice');

		expect(response.headers.get('content-type')).toBe('application/pdf');
		expect(await response.text()).toBe('%PDF');
		expect(elliot.requests).toHaveLength(1);
		expect(elliot.requests[0].request.headers['x-api-key']).toBe('key');
		expect(elliot.requests[0].body).toBe(await (await get('/invoices/1/html', 'alice')).text());
	});

	it('does not print without a login', async () => {
		elliot.requests.length = 0;

		expect((await get('/invoices/1/pdf')).status).toBe(303);
		expect(elliot.requests).toHaveLength(0);
	});
});
