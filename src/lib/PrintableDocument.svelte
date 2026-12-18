<script lang="ts">
	import { onMount, type Snippet } from 'svelte';

	// Has to be imported before Paged.js
	import { startPagination, type PagedConfig } from './pagination.js';
	import './pagedjs-browser.js';

	import { registerRepeatingHeader } from './handler/repeating-header-handler.js';

	import './default.css';
	import './font-fixes.css';
	import './preview.css';

	interface Props {
		children?: Snippet;
		/** Passed on to Paged.js, for example to delay the pagination with `before`. */
		config?: PagedConfig;
		/** Repeats the header of a table on every page. */
		repeatingHeader?: boolean;
	}

	let { children, config, repeatingHeader }: Props = $props();

	onMount(() => {
		if (repeatingHeader) registerRepeatingHeader();

		startPagination(config);
	});
</script>

{@render children?.()}
