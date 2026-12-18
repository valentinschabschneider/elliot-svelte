import { parse, type DefaultTreeAdapterTypes, type Token } from 'parse5';

import { getDocumentScripts, isHandlerName, type HandlerName } from '../paged/document-scripts.js';
import type { AssetLoader } from './asset-loader.js';
import { inlineCss } from './inline-css.js';

type Element = DefaultTreeAdapterTypes.Element;

/** Elements whose content can't be put into the document */
const UNSUPPORTED = ['iframe', 'object', 'embed', 'audio', 'video'];

const escapeAttribute = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

/** An inline script ends at the first `</script`, even inside of a string. */
const escapeScript = (code: string) =>
	code.replace(/<\/(script)/gi, '<\\/$1').replaceAll('<!--', '<\\!--');

const escapeStyle = (css: string) => css.replace(/<\/(style)/gi, '<\\/$1');

function* walk(node: DefaultTreeAdapterTypes.Node): Generator<Element> {
	if ('tagName' in node) yield node;
	if ('childNodes' in node) for (const child of node.childNodes) yield* walk(child);
	if ('content' in node) yield* walk(node.content);
}

function getAttribute(element: Element, name: string): string | undefined {
	return element.attrs.find((attribute) =>
		attribute.prefix ? `${attribute.prefix}:${attribute.name}` === name : attribute.name === name
	)?.value;
}

function getText(element: Element): string {
	return element.childNodes.map((node) => ('value' in node ? node.value : '')).join('');
}

/** Changes parts of the HTML and leaves everything else exactly as it is. */
class HtmlEditor {
	private readonly edits: { start: number; end: number; text: string }[] = [];

	constructor(private readonly html: string) {}

	replace({ startOffset, endOffset }: Token.Location, text: string): void {
		this.edits.push({ start: startOffset, end: endOffset, text });
	}

	insert(position: number, text: string): void {
		this.edits.push({ start: position, end: position, text });
	}

	setAttribute(element: Element, name: string, value: string | undefined): void {
		const location = element.sourceCodeLocation?.attrs?.[name];

		if (location) {
			this.replace(location, value === undefined ? '' : `${name}="${escapeAttribute(value)}"`);
		}
	}

	toString(): string {
		let result = '';
		let position = 0;

		for (const { start, end, text } of this.edits.sort((a, b) => a.start - b.start)) {
			// Inside of something that has already been replaced
			if (start < position) continue;

			result += this.html.slice(position, start) + text;
			position = end;
		}

		return result + this.html.slice(position);
	}
}

/** Keeps the candidate with the highest resolution, together with its descriptor. */
function pickLargest(srcset: string): { url: string; descriptor: string } | undefined {
	return [...srcset.matchAll(/([^\s,]\S*[^\s,])(?:\s+([\d.]+[wx]))?\s*(?:,|$)/g)]
		.map(([, url, descriptor = '1x']) => ({ url, descriptor }))
		.sort((a, b) => parseFloat(b.descriptor) - parseFloat(a.descriptor))[0];
}

/**
 * Turns a page into a document that needs nothing but itself: styles, images and fonts
 * are included, scripts are replaced by Paged.js.
 */
export async function inlineHtml(html: string, pageUrl: URL, loader: AssetLoader): Promise<string> {
	const elements = [...walk(parse(html, { sourceCodeLocationInfo: true }))].filter(
		// Elements that are not in the source, such as a missing <head>
		(element) => element.sourceCodeLocation
	);
	const editor = new HtmlEditor(html);
	const handlers = new Set<HandlerName>();

	const baseHref = elements.find(({ tagName }) => tagName === 'base');
	const base = new URL((baseHref && getAttribute(baseHref, 'href')) || '', pageUrl);

	const toDataUrl = async (address: string) => {
		if (/^data:/i.test(address.trim())) return address;

		return (await loader.load(new URL(address, base))).toDataUrl();
	};

	const inlineElement = async (element: Element): Promise<void> => {
		const { tagName } = element;
		const location = element.sourceCodeLocation!;
		const get = (name: string) => getAttribute(element, name);
		const remove = () => editor.replace(location, '');

		if (UNSUPPORTED.includes(tagName)) {
			throw new Error(`<${tagName}> can't be part of a printable document.`);
		}

		const style = get('style');

		if (style && /url\(/i.test(style)) {
			editor.setAttribute(element, 'style', await inlineCss(style, base, loader));
		}

		switch (tagName) {
			case 'script': {
				if (get('keep') === undefined) return remove();

				const src = get('src');

				if (src) {
					const code = (await loader.load(new URL(src, base))).text();
					const type = get('type') ? ` type="${escapeAttribute(get('type')!)}"` : '';

					editor.replace(location, `<script keep${type}>${escapeScript(code)}</script>`);
				}

				return;
			}

			case 'link': {
				const href = get('href');

				// SvelteKit leaves links to styles it has already inlined, they are disabled
				if (!/\bstylesheet\b/i.test(get('rel') ?? '') || get('disabled') !== undefined || !href) {
					return remove();
				}

				const url = new URL(href, base);
				const css = await inlineCss((await loader.load(url)).text(), url, loader, [url.href]);
				const media = get('media') ? ` media="${escapeAttribute(get('media')!)}"` : '';

				return editor.replace(location, `<style${media}>${escapeStyle(css)}</style>`);
			}

			case 'style': {
				const { startTag, endTag } = location;

				if (!startTag || !endTag) return;

				return editor.replace(
					{ ...location, startOffset: startTag.endOffset, endOffset: endTag.startOffset },
					escapeStyle(await inlineCss(getText(element), base, loader))
				);
			}

			case 'meta':
				if (get('name') === 'elliot-svelte:handlers') {
					(get('content') ?? '')
						.split(' ')
						.filter(isHandlerName)
						.forEach((name) => handlers.add(name));
					remove();
				} else if (/^(content-security-policy|refresh)$/i.test(get('http-equiv') ?? '')) {
					remove();
				}
				return;

			// Relative links would point to nowhere, all other addresses are already absolute
			case 'base':
			case 'noscript':
				return remove();

			case 'a':
			case 'area': {
				const href = get('href');

				if (href && !href.startsWith('#') && URL.canParse(href, base)) {
					editor.setAttribute(element, 'href', new URL(href, base).href);
				}
				return;
			}

			case 'source':
				// The <img> of a <picture> is the version every browser can show
				return remove();

			case 'img': {
				const largest = pickLargest(get('srcset') ?? '');

				if (largest) {
					editor.setAttribute(
						element,
						'srcset',
						`${await toDataUrl(largest.url)} ${largest.descriptor}`
					);
					editor.setAttribute(element, 'src', undefined);
				} else if (get('src')) {
					editor.setAttribute(element, 'src', await toDataUrl(get('src')!));
				}

				// Images outside of the screen would never load, and Paged.js waits for them
				editor.setAttribute(element, 'loading', undefined);
				return;
			}

			case 'input':
				if (get('src')) editor.setAttribute(element, 'src', await toDataUrl(get('src')!));
				return;

			case 'image':
			case 'feImage':
			case 'use':
				for (const name of ['href', 'xlink:href']) {
					const href = get(name);

					if (!href || href.startsWith('#')) continue;

					if (tagName === 'use') {
						throw new Error(`<use> can only show symbols of the same document, not ${href}.`);
					}

					editor.setAttribute(element, name, await toDataUrl(href));
				}
		}
	};

	await Promise.all(elements.map(inlineElement));

	const scripts = getDocumentScripts([...handlers])
		.map((code) => `<script>${escapeScript(code)}</script>`)
		.join('');
	const head = elements.find(({ tagName }) => tagName === 'head');
	const end = head?.sourceCodeLocation?.endTag?.startOffset;

	if (end === undefined) throw new Error('The page has no <head>.');

	editor.insert(end, scripts);

	return editor.toString();
}
