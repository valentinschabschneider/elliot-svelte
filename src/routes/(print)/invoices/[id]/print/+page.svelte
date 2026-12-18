<script lang="ts">
	import '@fontsource/inter/latin-400.css';
	import '@fontsource/inter/latin-700.css';

	import { PrintableDocument } from '#lib/index.js';

	import logo from '../../../../../example/logo.png';

	let { data } = $props();

	const { invoice } = $derived(data);
</script>

<svelte:head>
	<title>Invoice for {invoice.customer}</title>
</svelte:head>

<PrintableDocument repeatingHeader>
	<header class="font-sans text-sm">Invoice {invoice.id}</header>
	<footer class="font-sans text-sm">
		<span class="page-counter"></span> / <span class="total-page-counter"></span>
	</footer>

	<section class="font-sans">
		<img src={logo} alt="Logo" width="96" height="96" />
		<h1 class="text-2xl font-bold text-blue-700">{invoice.customer}</h1>
		<table class="mt-8 w-full">
			<thead>
				<tr class="bg-blue-100 text-left"><th class="p-2">Name</th><th class="p-2">Price</th></tr>
			</thead>
			<tbody>
				{#each invoice.items as item (item.name)}
					<tr><td class="p-2">{item.name}</td><td class="p-2">{item.price}</td></tr>
				{/each}
			</tbody>
		</table>
	</section>
</PrintableDocument>
