<script lang="ts">
	import { onMount, type Snippet } from 'svelte';

	// Has to be imported before Paged.js
	import { startPagination, type PagedConfig } from './paged/pagination.js';
	import './paged/pagedjs-browser.js';

	import { registerRepeatingHeader } from './paged/repeating-header-handler.js';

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

<svelte:head>
	{#if repeatingHeader}
		<!-- Without client-side rendering, renderPrintable adds the handler -->
		<meta name="elliot-svelte:handlers" content="repeating-header" />
	{/if}
</svelte:head>

{@render children?.()}
