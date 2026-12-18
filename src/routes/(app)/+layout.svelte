<script lang="ts">
	import { resolve } from '$app/paths';

	let { children, data } = $props();
</script>

<nav class="flex gap-4 border-b p-4">
	<a href={resolve('/')}>Invoices</a>
	<a href={resolve('/component')}>Component</a>
	{#if data.user}
		<span class="ml-auto">{data.user}</span>
	{/if}
</nav>

<main class="p-4">{@render children()}</main>
