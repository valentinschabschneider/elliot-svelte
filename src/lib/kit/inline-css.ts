import type { AssetLoader } from './asset-loader.js';

const string = String.raw`"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'`;
const url = String.raw`url\(\s*(?:${string}|(?:\\[^]|[^\s"'()\\])*)\s*\)`;

// Comments and strings are matched as well, so that nothing inside of them is replaced
const tokens = new RegExp(
	String.raw`/\*[^]*?\*/|@import\s+(?<source>${url}|${string})(?<conditions>[^;]*);?|(?<url>${url})|${string}`,
	'gi'
);

/** Returns the address in `url(...)` or in a string. */
function parseAddress(token: string): string {
	return token
		.replace(/^url\(\s*|\s*\)$/gi, '')
		.replace(/^(["'])([^]*)\1$/, '$2')
		.replace(/\\([0-9a-f]{1,6})\s?|\\([^])/gi, (_, code, character) =>
			code ? String.fromCodePoint(parseInt(code, 16)) : character
		);
}

async function replaceAsync(
	text: string,
	pattern: RegExp,
	replace: (match: RegExpMatchArray) => string | Promise<string>
): Promise<string> {
	const matches = [...text.matchAll(pattern)];
	const replacements = await Promise.all(matches.map(replace));

	let result = '';
	let position = 0;

	matches.forEach((match, i) => {
		result += text.slice(position, match.index) + replacements[i];
		position = match.index! + match[0].length;
	});

	return result + text.slice(position);
}

/** Wraps imported CSS in the conditions of its import: layer, supports and media. */
function applyConditions(css: string, conditions: string): string {
	const [, layer, supports, media] = conditions
		.trim()
		.match(/^(layer(?:\([^)]*\))?(?![\w-]))?\s*(supports\((?:[^()]|\([^()]*\))*\))?\s*([^]*)$/i)!;

	if (media) css = `@media ${media}{${css}}`;
	if (supports) css = `@supports ${supports.slice('supports'.length)}{${css}}`;
	if (layer) css = `@layer ${layer.replace(/^layer\(?|\)$/gi, '')}{${css}}`;

	return css;
}

/** Puts everything a stylesheet loads into the stylesheet. */
export async function inlineCss(
	css: string,
	base: URL,
	loader: AssetLoader,
	parents: string[] = []
): Promise<string> {
	return replaceAsync(css, tokens, async (match) => {
		const { source, conditions, url } = match.groups!;

		if (source) {
			const imported = new URL(parseAddress(source), base);

			if (parents.includes(imported.href)) return '';

			const asset = await loader.load(imported);

			return applyConditions(
				await inlineCss(asset.text(), imported, loader, [...parents, imported.href]),
				conditions
			);
		}

		if (url) {
			const address = parseAddress(url);

			// `#id` points to an element of the document, for example an SVG filter
			if (!address || address.startsWith('#') || /^data:/i.test(address)) return match[0];

			return `url("${(await loader.load(new URL(address, base))).toDataUrl()}")`;
		}

		return match[0];
	});
}
