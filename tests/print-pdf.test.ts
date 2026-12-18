import { afterEach, beforeEach, expect, it } from 'vitest';

import { collectPdf, ElliotError, printPdf, queuePdf } from '../src/lib/api/index.js';
import { FakeElliot } from './fake-elliot.js';

let elliot: FakeElliot;
let options: { url: string; apiKey: string };

beforeEach(async () => {
	elliot = new FakeElliot();
	await elliot.start();
	options = { url: elliot.url, apiKey: 'key' };
});

afterEach(() => elliot.stop());

it('prints without the network and with the Paged.js of the document', async () => {
	expect(Buffer.from(await printPdf('<p>ä</p>', options)).toString()).toBe('%PDF');

	const [{ request, query, body }] = elliot.requests;

	expect(request.url).toMatch(/^\/print\/now\?/);
	expect(request.headers['x-api-key']).toBe('key');
	expect(Object.fromEntries(query)).toEqual({
		outputType: 'pdf',
		injectPolyfill: 'false',
		offline: 'true'
	});
	expect(body).toBe('<p>ä</p>');
});

it('passes on the options', async () => {
	await printPdf('', { ...options, offline: false, compressionLevel: 4, timeout: 5000 });

	expect(Object.fromEntries(elliot.requests[0].query)).toMatchObject({
		offline: 'false',
		compressionLevel: '4',
		timeout: '5000'
	});
});

it('uses the same defaults for the queue', async () => {
	elliot.response = {
		status: 201,
		headers: { 'content-type': 'application/json' },
		body: '{"id":"job-1"}'
	};

	expect(await queuePdf('', { ...options, callbackUrl: 'https://app.test/' })).toBe('job-1');
	expect(Object.fromEntries(elliot.requests[0].query)).toEqual({
		outputType: 'pdf',
		injectPolyfill: 'false',
		offline: 'true',
		callbackUrl: 'https://app.test/'
	});
});

it('exports the error class that is thrown', async () => {
	elliot.response = { status: 404, headers: {}, body: '{"message":"Job not found"}' };

	await expect(collectPdf('job-1', options)).rejects.toBeInstanceOf(ElliotError);
});
