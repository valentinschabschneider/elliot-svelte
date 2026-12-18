# Elliot Svelte

Svelte component to preview documents with [Paged.js](https://pagedjs.org) and print them with [Elliot](https://github.com/valentinschabschneider/elliot).

```svelte
<script>
	import { PrintableDocument } from 'elliot-svelte';

	const config = {
		before: () => document.fonts.ready,
		after: (flow) => console.log(`Created ${flow.total} pages`)
	};
</script>

<PrintableDocument repeatingHeader {config}>
	<header>Invoice</header>
	<footer><span class="page-counter"></span> / <span class="total-page-counter"></span></footer>

	<section>First page</section>
	<section>Second page</section>
</PrintableDocument>
```

## Props

| Name              | Description                                                                                                           |
| ----------------- | --------------------------------------------------------------------------------------------------------------------- |
| `config`          | Config for Paged.js. `before` delays the pagination until its promise resolves, `after` runs when all pages are done. |
| `repeatingHeader` | Repeats the header of a table on every page it spans.                                                                 |

The pagination starts once the component is mounted, so everything the document shows has to be there by then or be waited for in `before`. Paged.js waits for images by itself.

## Printing with Elliot

Set `injectPolyfill=false` when you give Elliot the URL of a page with this component:

```
POST /print/now?outputType=pdf&injectPolyfill=false&url=https://example.com/invoice
```

The component already contains Paged.js. With the default of `true` Elliot loads a second one and the document is paginated twice.

## Links to a document

Paged.js replaces the content of the whole page. Open documents with a full page load, for example with `data-sveltekit-reload` on the link.

## Moving from `@deckweiss/elliot-svelte`

- Change the import to `elliot-svelte`.
- Set `injectPolyfill=false` in your requests to Elliot. Production builds with the old package did not contain Paged.js at all, so Elliot had to inject it. Now they do.
- `config` now takes effect, remove workarounds that set `window.PagedConfig` yourself.
- Remove `waitImageLoading`. It never delayed anything, and Paged.js waits for images on its own.
