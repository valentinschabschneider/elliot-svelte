<script lang="ts">
	import '@fontsource/inter/latin-400.css';
	import '@fontsource/inter/latin-700.css';
	import '@fontsource/inter/latin-ext-400.css';
	import '@fontsource/inter/latin-ext-700.css';

	import { PrintableDocument } from '#lib/index.js';

	import logo from '../../../../../example/logo.png';

	let { data } = $props();

	const { invoice } = $derived(data);

	// The server renders the document, so the language and time zone should not depend on it
	const currency = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' });
	const date = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'Europe/Vienna' });
	const percent = new Intl.NumberFormat('en-GB', { style: 'percent' });

	const money = (cents: number) => currency.format(cents / 100);
</script>

<svelte:head>
	<title>Invoice {invoice.number}</title>
</svelte:head>

<PrintableDocument repeatingHeader>
	<!-- The header and footer are on every page -->
	<header class="font-sans text-sm">
		<div class="flex items-start justify-between text-left">
			<div>
				<h1 class="text-3xl font-bold">Invoice</h1>
				<table class="mt-6">
					<tbody>
						<tr><th class="pr-4 text-left">Invoice number</th><td>{invoice.number}</td></tr>
						<tr><th class="pr-4 text-left">Date</th><td>{date.format(invoice.date)}</td></tr>
					</tbody>
				</table>
			</div>
			<img src={logo} alt="Example Kitchenware" width="112" height="112" />
		</div>
	</header>

	<footer class="font-sans">
		<div class="border-t border-slate-300 pt-4 text-left text-xs">
			<p>
				Our terms of delivery apply. Please report damaged goods as soon as you have received them.
				The goods remain our property until they are paid in full.
			</p>
			<div class="mt-3 flex items-end justify-between">
				<p>Example Kitchenware Ltd, company number 000000x, VAT number ATU00000000</p>
				<p class="text-sm whitespace-nowrap">
					Page <span class="page-counter"></span> of <span class="total-page-counter"></span>
				</p>
			</div>
		</div>
	</footer>

	<section class="font-sans text-sm">
		<div class="flex justify-between gap-4">
			<address class="not-italic">
				<strong>Example Kitchenware Ltd</strong><br />
				Factory Street 1<br />
				3340 Waidhofen<br />
				Austria
			</address>
			<address class="max-w-60 wrap-break-word not-italic">
				<strong>Bill to</strong><br />
				{invoice.customer.name}<br />
				{invoice.customer.street}<br />
				{invoice.customer.city}<br />
				{invoice.customer.country}<br />
				<a href="mailto:{invoice.customer.email}">{invoice.customer.email}</a>
				{#if invoice.customer.vat}
					<br />{invoice.customer.vat}
				{/if}
			</address>
			<address class="not-italic">
				<strong>Ship to</strong><br />
				{invoice.customer.name}<br />
				{invoice.customer.street}<br />
				{invoice.customer.city}<br />
				{invoice.customer.country}
			</address>
		</div>

		<table class="mt-8 w-full">
			<!-- Repeated on every page, because of repeatingHeader -->
			<thead>
				<tr class="border-b-2 border-black">
					<th class="py-1 text-left">Article</th>
					<th class="py-1 text-left">Description</th>
					<th class="py-1 text-right">Quantity</th>
					<th class="py-1 text-right">Price</th>
					<th class="py-1 text-right">Total</th>
				</tr>
			</thead>
			<tbody>
				{#each invoice.items as item (item.article)}
					<tr class="break-inside-avoid align-top">
						<td class="w-24 py-1">{item.article}</td>
						<td class="py-1">{item.description}</td>
						<td class="w-20 py-1 text-right">{item.quantity}</td>
						<td class="w-24 py-1 text-right">{money(item.price)}</td>
						<td class="w-28 py-1 text-right">{money(item.total)}</td>
					</tr>
				{/each}
			</tbody>
		</table>

		<!-- Not in the table, so that it stays together on one page -->
		<table class="mt-2 ml-auto break-inside-avoid border-t border-slate-300">
			<tbody>
				{@render sum('Net value of goods', invoice.subtotal)}
				{@render sum('Shipping', invoice.shipping)}
				{@render sum('Total without VAT', invoice.net)}
				{@render sum(`VAT ${percent.format(invoice.taxRate)}`, invoice.tax)}
				<tr class="font-bold">
					<td class="py-1 text-right">Total</td>
					<td class="w-28 py-1 text-right">{money(invoice.total)}</td>
				</tr>
			</tbody>
		</table>
	</section>
</PrintableDocument>

{#snippet sum(label: string, cents: number)}
	<tr>
		<td class="py-1 text-right">{label}</td>
		<td class="w-28 py-1 text-right">{money(cents)}</td>
	</tr>
{/snippet}

<style>
	/* Space for the header and footer */
	@page {
		margin-top: 60mm;
		margin-bottom: 45mm;
	}
</style>
