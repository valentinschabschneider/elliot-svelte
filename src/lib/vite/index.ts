import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Plugin, Rollup } from 'vite';

import { PLACEHOLDER, type EmbeddedAssets } from '../kit/embedded-assets.js';

export interface PrintablePluginOptions {
	/** Directories in `src/routes` with the pages that can be printed. Default: `['(print)']` */
	routes?: string[];
}

/**
 * SvelteKit builds the client while it builds the server, with another instance of the
 * plugin and possibly of this module.
 */
const shared = globalThis as { __elliotSvelteAssets?: EmbeddedAssets };

/** Returns the path of a page or layout, such as `(print)/invoice/+page.svelte`. */
function getRoute(id: string): string | undefined {
	return id.replaceAll('\\', '/').split('?')[0].split('/src/routes/')[1];
}

const getDirectory = (route: string) => route.slice(0, route.lastIndexOf('/') + 1);

/** Finds the modules of all printable pages, and of the layouts around them. */
function findPrintable(ids: string[], directories: string[]): Set<string> {
	const routes = new Map(ids.map((id) => [id, getRoute(id)]));
	const pages = [...routes.values()].filter(
		(route): route is string =>
			!!route && directories.some((directory) => `/${route}`.includes(`/${directory}/`))
	);

	return new Set(
		ids.filter((id) => {
			const route = routes.get(id);

			if (!route) return false;
			if (pages.includes(route)) return true;

			return (
				/(^|\/)\+layout[^/]*$/.test(route) &&
				pages.some((page) => page.startsWith(getDirectory(route)))
			);
		})
	);
}

function collectAssets(
	bundle: Rollup.OutputBundle,
	directories: string[]
): EmbeddedAssets | undefined {
	const chunks = Object.values(bundle).filter((output) => output.type === 'chunk');
	const printable = findPrintable(
		chunks.flatMap((chunk) => chunk.moduleIds),
		directories
	);

	if (!printable.size) return;

	const files = new Set<string>();
	const visited = new Set<string>();

	const visit = (file: string): void => {
		const chunk = bundle[file];

		if (visited.has(file) || chunk?.type !== 'chunk') return;

		visited.add(file);
		chunk.viteMetadata?.importedCss.forEach((css) => files.add(css));
		chunk.viteMetadata?.importedAssets.forEach((asset) => files.add(asset));
		chunk.imports.forEach(visit);
	};

	for (const chunk of chunks) {
		if (chunk.moduleIds.some((id) => printable.has(id))) visit(chunk.fileName);
	}

	const assets: EmbeddedAssets = {};
	const names = Object.values(bundle).filter((output) => output.type === 'asset');

	const add = (file: string): void => {
		const output = bundle[file];

		if (file in assets || output?.type !== 'asset') return;

		const content = Buffer.from(output.source);

		if (!file.endsWith('.css')) {
			assets[file] = content.toString('base64');
			return;
		}

		const css = content.toString('utf8');

		assets[file] = css;

		// Fonts and images of the stylesheet
		for (const { fileName } of names) {
			if (css.includes(fileName.split('/').pop()!)) add(fileName);
		}
	};

	files.forEach(add);

	return assets;
}

/**
 * Makes the styles, fonts and images of printable pages available to `renderPrintable`.
 * A production build can't read them otherwise.
 */
export function printable({ routes = ['(print)'] }: PrintablePluginOptions = {}): Plugin {
	let isServerBuild = false;
	let outDir: string;

	return {
		name: 'elliot-svelte',
		apply: 'build',
		enforce: 'pre',

		config: () => ({ ssr: { noExternal: ['elliot-svelte'] } }),

		configResolved(config) {
			isServerBuild = !!config.build.ssr;
			outDir = resolve(config.root, config.build.outDir);
		},

		generateBundle: {
			// After all styles are done
			order: 'post',
			handler(_, bundle) {
				if (isServerBuild) return;

				shared.__elliotSvelteAssets = collectAssets(bundle, routes);

				if (!shared.__elliotSvelteAssets) {
					this.warn(`There are no pages in ${routes.join(', ')}, so nothing can be printed.`);
				}
			}
		},

		closeBundle: {
			// Before SvelteKit hands the files over to the adapter
			order: 'pre',
			sequential: true,
			async handler() {
				const assets = shared.__elliotSvelteAssets;

				if (!isServerBuild || !assets) return;

				const json = JSON.stringify(JSON.stringify(assets));
				const placeholder = new RegExp(`(["'\`])${PLACEHOLDER}\\1`, 'g');

				for (const file of await readdir(outDir, { recursive: true })) {
					if (!file.endsWith('.js')) continue;

					const path = join(outDir, file);
					const code = await readFile(path, 'utf8');

					if (code.includes(PLACEHOLDER)) {
						await writeFile(
							path,
							code.replace(placeholder, () => json)
						);
					}
				}
			}
		}
	};
}
