<script lang="ts">
	import { resolve } from '$app/paths';

	import { PrintPreview } from '#lib/index.js';

	let { data } = $props();
</script>

<h1 class="text-2xl font-bold">Invoices</h1>

{#each data.invoices as { id, customer } (id)}
	<div class="mt-4 flex gap-4">
		<h2>{customer.name}</h2>
		<a class="underline" href={resolve('/(app)/invoices/[id]/pdf', { id })} data-sveltekit-reload>
			PDF
		</a>
	</div>
	<PrintPreview
		class="h-[80vh] w-full border"
		title="Invoice for {customer.name}"
		src={resolve('/(app)/invoices/[id]/html', { id })}
	/>
{/each}
