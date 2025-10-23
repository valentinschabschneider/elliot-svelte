<script lang="ts">
	import { onMount, type Snippet } from 'svelte';

	import './pagedjs-browser.js';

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

	if (waitImageLoading) {
		import('./handler/image-loading-handler.js');
	}

	if (repeatingHeader) {
		import('./handler/repeating-header-handler.js');
	}

	onMount(() => {
		if (config) {
			window.PagedConfig = {
				...window.PagedConfig,
				config
			};
		}
	});
</script>

{@render children?.()}
