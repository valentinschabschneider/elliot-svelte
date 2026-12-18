<script lang="ts">
	// This layout is also around printed pages, so everything else is in the one of (app)
	import '../app.css';

	let { children } = $props();
</script>

{@render children()}
