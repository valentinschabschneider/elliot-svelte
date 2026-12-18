<script lang="ts">
	import { resolve } from '$app/paths';

	let { data } = $props();
</script>

<h1 class="text-2xl font-bold">Invoices</h1>

{#each data.invoices as { id, customer } (id)}
	<h2 class="mt-4">{customer}</h2>
	<iframe
		class="h-[80vh] w-full border"
		title="Invoice for {customer}"
		src={resolve('/(app)/invoices/[id]/html', { id })}
	></iframe>
{/each}
