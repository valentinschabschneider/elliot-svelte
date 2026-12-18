<script>
	import PrintableDocument from '#lib/PrintableDocument.svelte';

	const rows = Array.from({ length: 90 }, (_, i) => ({ name: `Item ${i + 1}`, price: i + 1 }));

	let prepared = $state(false);

	/** @type {import('#lib/index.js').PagedConfig} */
	const config = {
		// The pagination waits for this
		before: async () => {
			await new Promise((resolve) => setTimeout(resolve, 100));
			prepared = true;
		},
		after: (flow) => console.log(`Created ${flow.total} pages`)
	};
</script>

<PrintableDocument repeatingHeader {config}>
	<header>Example invoice</header>
	<footer><span class="page-counter"></span> / <span class="total-page-counter"></span></footer>

	<section>
		<h1>Invoice</h1>
		<p>{prepared ? 'The before hook has finished.' : 'The before hook did not run.'}</p>
	</section>
	<section>
		<table>
			<thead>
				<tr><th>Name</th><th>Price</th></tr>
			</thead>
			<tbody>
				{#each rows as row (row.name)}
					<tr><td>{row.name}</td><td>{row.price}</td></tr>
				{/each}
			</tbody>
		</table>
	</section>
</PrintableDocument>
