const invoices = [
	{ id: '1', owner: 'alice', customer: 'Miller & Sons', items: 60 },
	{ id: '2', owner: 'bob', customer: 'Bakery Huber', items: 3 }
];

export function getInvoices(user: string) {
	return invoices.filter(({ owner }) => owner === user);
}

export function getInvoice(user: string, id: string) {
	const invoice = getInvoices(user).find((invoice) => invoice.id === id);

	if (!invoice) return;

	return {
		...invoice,
		items: Array.from({ length: invoice.items }, (_, i) => ({
			name: `Item ${i + 1}`,
			price: i + 1
		}))
	};
}
