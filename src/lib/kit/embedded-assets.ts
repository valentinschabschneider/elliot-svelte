/** Content of a file, as text for CSS and as base64 for everything else. */
export type EmbeddedAssets = Record<string, string>;

/** The Vite plugin replaces this after the build, when all files exist. */
export const PLACEHOLDER = '__ELLIOT_SVELTE_ASSETS__';

const embedded = { json: '__ELLIOT_SVELTE_ASSETS__' };

let assets: EmbeddedAssets | undefined;

/** Only available in production builds that use the Vite plugin. */
export function getEmbeddedAssets(): EmbeddedAssets | undefined {
	if (!assets && embedded.json.startsWith('{')) assets = JSON.parse(embedded.json);

	return assets;
}
