/** https://pagedjs.org/documentation/2-getting-started-with-paged.js/ */
export interface PagedConfig {
	/** Set to false to not start the pagination. Elliot always starts it itself. */
	auto?: boolean;
	/** Runs before the pagination, which waits for the returned promise. */
	before?: () => unknown;
	/** Runs after the pagination. */
	after?: (flow: { total: number }) => unknown;
	content?: unknown;
	stylesheets?: unknown[];
	renderTo?: unknown;
	settings?: Record<string, unknown>;
}

declare global {
	interface Window {
		PagedConfig?: PagedConfig;
	}
}

let start: () => void;
const started = new Promise<void>((resolve) => (start = resolve));

let documentConfig: PagedConfig = {};

/**
 * Paged.js reads `window.PagedConfig` while it loads and starts right away, which is
 * before any component is mounted. So this module has to be imported before Paged.js.
 * It adds a `before` hook that holds the pagination back until `startPagination`.
 *
 * Elliot up to 0.6.1 calls the hooks more than once, the ones of the document still
 * run only once.
 */
if (typeof window !== 'undefined') {
	const config = (window.PagedConfig ??= {});
	const { before, after } = config;

	let beforeDone: Promise<void> | undefined;
	let afterDone: Promise<void> | undefined;

	config.settings ??= {};

	config.before = () =>
		(beforeDone ??= (async () => {
			await started;
			await before?.();
			await documentConfig.before?.();
		})());

	config.after = async (flow) => {
		// Without a flow nothing has been paginated yet
		if (!flow) return;

		await (afterDone ??= (async () => {
			await after?.(flow);
			await documentConfig.after?.(flow);
		})());
	};
}

/** Starts the pagination with the config of the document. */
export function startPagination(config: PagedConfig = {}): void {
	documentConfig = config;

	const { auto, content, stylesheets, renderTo, settings } = config;
	const pagedConfig = window.PagedConfig!;

	// Elliot sets this to false and must be able to rely on it
	if (auto === false) pagedConfig.auto = false;

	if (content) pagedConfig.content = content;
	if (stylesheets) pagedConfig.stylesheets = stylesheets;
	if (renderTo) pagedConfig.renderTo = renderTo;

	// Paged.js already holds on to this object
	Object.assign(pagedConfig.settings!, settings);

	start();
}
