import { afterEach, beforeEach, expect, it } from 'vitest';

import { collectPdf, getPdfJob, queuePdf, watchPdfJob, type PdfJob } from '../src/lib/api/index.js';
import { FakeElliot } from './fake-elliot.js';

let elliot: FakeElliot;
let options: { url: string; apiKey: string };

const json = (body: object) => ({
	status: 200,
	headers: { 'content-type': 'application/json' },
	body: JSON.stringify(body)
});

const stream = (...jobs: PdfJob[]) => ({
	status: 200,
	headers: { 'content-type': 'text/event-stream' },
	body: '\n' + jobs.map((job, id) => `id: ${id}\ndata: ${JSON.stringify(job)}\n\n`).join('')
});

async function watch(): Promise<string[]> {
	const states = [];

	for await (const { state } of watchPdfJob('job-1', options)) states.push(state);

	return states;
}

beforeEach(async () => {
	elliot = new FakeElliot();
	await elliot.start();
	options = { url: elliot.url, apiKey: 'key' };
});

afterEach(() => elliot.stop());

it('adds a document to the queue', async () => {
	elliot.response = json({ id: 'job-1' });

	expect(
		await queuePdf('<p>ä</p>', {
			...options,
			timeout: 5000,
			callbackUrl: 'https://app.test/?a=b&c'
		})
	).toBe('job-1');

	const [{ request, query, body }] = elliot.requests;

	expect(request.url).toMatch(/^\/print\/soon\?/);
	expect(request.headers['x-api-key']).toBe('key');
	expect(Object.fromEntries(query)).toEqual({
		outputType: 'pdf',
		injectPolyfill: 'false',
		offline: 'true',
		timeout: '5000',
		callbackUrl: 'https://app.test/?a=b&c'
	});
	expect(body).toBe('<p>ä</p>');
});

it('returns the state of a job', async () => {
	elliot.response = json({ state: 'failed', error: 'Timeout' });

	expect(await getPdfJob('job-1', options)).toEqual({ state: 'failed', error: 'Timeout' });
	expect(elliot.requests[0].request.url).toBe('/print/soon/jobs/job-1');
});

it('follows a job until it is completed', async () => {
	elliot.response = stream({ state: 'waiting' }, { state: 'loading' }, { state: 'completed' });

	expect(await watch()).toEqual(['waiting', 'loading', 'completed']);
	expect(elliot.requests[0].request.url).toBe('/print/soon/jobs/job-1/listen');
	expect(elliot.requests[0].request.headers['x-api-key']).toBe('key');
});

it('notices when a job is gone or the connection ends', async () => {
	elliot.response = stream({ state: 'loading' }, { state: 'removed', error: 'Job not found' });
	await expect(watch()).rejects.toMatchObject({ name: 'ElliotError', status: 404 });

	elliot.response = stream({ state: 'loading' });
	await expect(watch()).rejects.toMatchObject({ name: 'ElliotError', status: 502 });
});

it('collects the PDF and removes it unless it should be kept', async () => {
	expect(Buffer.from(await collectPdf('job-1', options)).toString()).toBe('%PDF');
	await collectPdf('job-1', { ...options, keep: true });

	expect(elliot.requests.map(({ request }) => request.url)).toEqual([
		'/print/soon/jobs/job-1/collect?cleanupJob=true',
		'/print/soon/jobs/job-1/collect?cleanupJob=false'
	]);
});

it('passes on the errors of Elliot', async () => {
	elliot.response = { status: 400, headers: {}, body: '{"message":"Job not finished yet"}' };

	await expect(collectPdf('job-1', options)).rejects.toMatchObject({
		status: 400,
		message: 'Elliot could not return the PDF: Job not finished yet (400)'
	});
});

it.each(['..', '../now', 'a/b', 'a?b', ''])('does not ask for the job "%s"', async (id) => {
	await expect(getPdfJob(id, options)).rejects.toMatchObject({ status: 404 });
	expect(elliot.requests).toHaveLength(0);
});
