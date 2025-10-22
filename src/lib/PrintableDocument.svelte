<script lang="ts">
	import { onMount, type Snippet } from 'svelte';

	import './default.css';
	import './font-fixes.css';
	import './preview.css';

	interface Props {
		children?: Snippet;
		config?: Record<string, any>;
		waitImageLoading?: boolean;
		repeatingHeader?: boolean;
	}

	let { children, config, waitImageLoading, repeatingHeader }: Props = $props();

	onMount(async () => {
		await import('./pagedjs-browser.js');

		if (waitImageLoading) {
			await import('./handler/image-loading-handler.js');
		}

		if (repeatingHeader) {
			await import('./handler/repeating-header-handler.js');
		}

		if (config) {
			window.PagedConfig = {
				...window.PagedConfig,
				config
			};
		}
	});
</script>

{@render children?.()}
