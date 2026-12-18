<script lang="ts">
	import type { HTMLIframeAttributes } from 'svelte/elements';

	interface Props extends Omit<HTMLIframeAttributes, 'srcdoc' | 'sandbox'> {
		/** Describes the document for screen readers. */
		title: string;
		/** Address of an endpoint that returns the document. */
		src?: string;
		/**
		 * The document itself. A content security policy of the page around it has to allow
		 * inline scripts and styles then, with `src` it doesn't.
		 */
		html?: string;
	}

	let { html, ...attributes }: Props = $props();
</script>

<!-- Paged.js has to run, but nothing in the document gets access to the app -->
<iframe {...attributes} srcdoc={html} sandbox="allow-scripts"></iframe>
