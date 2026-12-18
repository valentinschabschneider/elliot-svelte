import { afterEach, beforeEach, expect, it } from 'vitest';

import { printPdf, type PrintPdfOptions } from '../src/lib/api/index.js';
import { FakeElliot } from './fake-elliot.js';

let elliot: FakeElliot;

const print = (options: Partial<PrintPdfOptions> = {}) =>
	printPdf('<p>ä</p>', { url: elliot.url, apiKey: 'key', ...options });

beforeEach(async () => {
	elliot = new FakeElliot();
	await elliot.start();
});

afterEach(() => elliot.stop());

it('sends the document and returns the PDF', async () => {
	expect(Buffer.from(await print()).toString()).toBe('%PDF');

	const [{ request, query, body }] = elliot.requests;

	expect(request.method).toBe('POST');
	expect(request.url).toMatch(/^\/print\/now\?/);
	expect(request.headers).toMatchObject({
		'x-api-key': 'key',
		'content-type': 'text/html; charset=utf-8'
	});
	expect(Object.fromEntries(query)).toEqual({
		outputType: 'pdf',
		injectPolyfill: 'false',
		offline: 'true'
	});
	expect(body).toBe('<p>ä</p>');
});

it('passes on the options and keeps the path of the address', async () => {
	await print({
		url: `${elliot.url}/elliot/`,
		offline: false,
		compressionLevel: 4,
		timeout: 5000
	});

	const [{ request, query }] = elliot.requests;

	expect(request.url).toMatch(/^\/elliot\/print\/now\?/);
	expect(Object.fromEntries(query)).toMatchObject({
		offline: 'false',
		compressionLevel: '4',
		timeout: '5000'
	});
});

it.each([
	['{"statusCode":401,"message":"Unauthorized"}', 'Unauthorized (401)'],
	['{"message":["timeout must be positive","other"]}', 'timeout must be positive, other (401)'],
	['<h1>Proxy</h1>', 'Unauthorized (401)']
])('throws the error of Elliot for %s', async (body, message) => {
	elliot.response = { status: 401, headers: {}, body };

	await expect(print()).rejects.toMatchObject({
		name: 'ElliotError',
		status: 401,
		message: `Elliot could not print the document: ${message}`
	});
});

it('does not accept anything else than a PDF', async () => {
	elliot.response = { status: 200, headers: { 'content-type': 'text/html' }, body: 'Login' };

	await expect(print()).rejects.toThrow('did not answer with a PDF');
});

it('does not send the key to another address', async () => {
	const other = new FakeElliot();

	await other.start();
	elliot.response = { status: 307, headers: { location: other.url }, body: '' };

	await expect(print()).rejects.toThrow();
	expect(other.requests).toHaveLength(0);

	other.stop();
});

it('can be cancelled', async () => {
	await expect(print({ signal: AbortSignal.abort() })).rejects.toThrow('aborted');
});
