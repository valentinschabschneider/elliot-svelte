// Everything in here is made up. Prices are in cents.

const customers = {
	miller: {
		name: 'Miller & Sons',
		street: 'Harbour Road 12',
		city: '4020 Linz',
		country: 'Austria',
		email: 'orders.and.accounting@miller-and-sons.example',
		vat: 'ATU00000000'
	},
	huber: {
		name: 'Bakery Huber',
		street: 'Church Square 3',
		city: '5020 Salzburg',
		country: 'Austria',
		email: 'hello@bakery-huber.example',
		vat: undefined
	}
};

const products = [
	{ description: 'Enamel saucepan 16 cm', price: 4290 },
	{ description: 'Enamel mug', price: 1450 },
	{
		description:
			'Roasting tin with a lid, suitable for all hobs including induction, 38 × 26 cm, dark blue',
		price: 8990
	},
	{ description: 'Spoon rack 38 cm', price: 2680 },
	{ description: 'Milk jug 1.5 l', price: 3875 }
];

const invoices = [
	{ id: '1', owner: 'alice', number: 'EX-0001', customer: customers.miller, positions: 60 },
	{ id: '2', owner: 'bob', number: 'EX-0002', customer: customers.huber, positions: 3 }
];

const SHIPPING = 490;
const TAX_RATE = 0.2;

export function getInvoices(user: string) {
	return invoices.filter(({ owner }) => owner === user);
}

export function getInvoice(user: string, id: string) {
	const invoice = getInvoices(user).find((invoice) => invoice.id === id);

	if (!invoice) return;

	const items = Array.from({ length: invoice.positions }, (_, i) => {
		const { description, price } = products[i % products.length];
		const quantity = (i % 4) + 1;

		return {
			article: String(887001 + i).padStart(7, '0'),
			description,
			quantity,
			price,
			total: quantity * price
		};
	});

	const subtotal = items.reduce((sum, { total }) => sum + total, 0);
	const net = subtotal + SHIPPING;
	const tax = Math.round(net * TAX_RATE);

	return {
		...invoice,
		date: new Date('2026-12-01'),
		items,
		subtotal,
		shipping: SHIPPING,
		net,
		taxRate: TAX_RATE,
		tax,
		total: net + tax
	};
}
