import type { RequestEvent } from '@sveltejs/kit';

import { getEmbeddedAssets } from './embedded-assets.js';
import { getMimeType } from './mime-types.js';

export interface Asset {
	type: string;
	/** Text of a stylesheet or script */
	text(): string;
	toDataUrl(): string;
}

function createAsset(type: string, content: Buffer): Asset {
	return {
		type,
		text: () => content.toString('utf8'),
		toDataUrl: () => `data:${type.replaceAll(' ', '')};base64,${content.toString('base64')}`
	};
}

/** Files of the build are found by their path, no matter which base path or CDN they are under. */
function findEmbedded(url: URL): Asset | undefined {
	const assets = getEmbeddedAssets();

	if (!assets) return;

	const segments = decodeURIComponent(url.pathname).split('/').filter(Boolean);

	for (let i = 0; i < segments.length; i++) {
		const path = segments.slice(i).join('/');

		if (Object.hasOwn(assets, path)) {
			return createAsset(
				getMimeType(path),
				Buffer.from(assets[path], path.endsWith('.css') ? 'utf8' : 'base64')
			);
		}
	}
}

/**
 * Loads everything that ends up in the HTML. Other hosts have to be allowed, because
 * the addresses can come from user content and are requested by the server.
 */
export class AssetLoader {
	private readonly assets = new Map<string, Promise<Asset>>();

	constructor(
		private readonly event: Pick<RequestEvent, 'fetch' | 'url'>,
		private readonly allowedOrigins: string[]
	) {}

	load(url: URL): Promise<Asset> {
		const key = url.href.split('#')[0];

		let asset = this.assets.get(key);

		if (!asset) {
			asset = this.loadUncached(url);
			this.assets.set(key, asset);
		}

		return asset;
	}

	private async loadUncached(url: URL): Promise<Asset> {
		const embedded = findEmbedded(url);

		if (embedded) return embedded;

		if (url.origin !== this.event.url.origin && !this.allowedOrigins.includes(url.origin)) {
			throw new Error(
				`The document loads ${url.href}. Add "${url.origin}" to allowedOrigins if this is intended.`
			);
		}

		const response = await this.event.fetch(url, { redirect: 'error' });

		if (!response.ok) {
			const hint = url.pathname.includes('/immutable/')
				? ' Files of the build are only available with the Vite plugin from elliot-svelte/vite, and the page has to be in one of its routes.'
				: '';

			throw new Error(`Could not load ${url.href}: ${response.status}.${hint}`);
		}

		return createAsset(
			response.headers.get('content-type') ?? getMimeType(url.pathname),
			Buffer.from(await response.arrayBuffer())
		);
	}
}
