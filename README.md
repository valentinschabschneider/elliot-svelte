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

## One HTML string for preview and print

`renderPrintable` turns a page of your SvelteKit app into one HTML string that contains its data, styles, fonts, images and Paged.js. Show the string as a preview and send the same string to Elliot. Elliot never needs access to your app, so the page can stay behind your login.

1. Add the plugin to `vite.config.ts`. It makes the files of printable pages available in production builds.

   ```ts
   import { printable } from 'elliot-svelte/vite';

   export default defineConfig({ plugins: [sveltekit(), printable()] });
   ```

2. Put printable pages into a `(print)` group, and turn off client-side rendering there:

   ```
   src/routes/
     +layout.svelte              only what printed pages need too, such as the global CSS
     (app)/+layout.svelte        navigation, analytics and everything else
     (app)/invoices/[id]/html/+server.ts
     (print)/+layout.ts          export const csr = false;
     (print)/invoices/[id]/print/+page.server.ts
     (print)/invoices/[id]/print/+page.svelte
   ```

3. Add an endpoint for the preview and one for the PDF. Both use the same HTML:

   ```ts
   // (app)/invoices/[id]/html/+server.ts
   import { createPreviewResponse, renderPrintable } from 'elliot-svelte/kit';

   export const GET = async (event) =>
   	createPreviewResponse(await renderPrintable(event, `/invoices/${event.params.id}/print`));
   ```

   ```ts
   // (app)/invoices/[id]/pdf/+server.ts
   import { printPdf } from 'elliot-svelte/api';
   import { renderPrintable } from 'elliot-svelte/kit';

   export const GET = async (event) => {
   	const html = await renderPrintable(event, `/invoices/${event.params.id}/print`);
   	const pdf = await printPdf(html, { url: ELLIOT_URL, apiKey: ELLIOT_API_KEY });

   	return new Response(pdf, { headers: { 'content-type': 'application/pdf' } });
   };
   ```

4. Show the preview:

   ```svelte
   <script>
   	import { PrintPreview } from 'elliot-svelte';
   </script>

   <PrintPreview title="Invoice" src="/invoices/{id}/html" />
   <a href="/invoices/{id}/pdf" data-sveltekit-reload>PDF</a>
   ```

The page is loaded with the cookies of the current request. If it redirects to your login or returns an error, `renderPrintable` does the same. It keeps the status, and the message if a `load` function in a `+page.server.js` or `+layout.server.js` has passed one to `error`. The preview and the PDF have the same page breaks in Chromium.

Elliot needs a version that has the `offline` option, older ones only accept small documents. This works with SvelteKit 2 and 3. This repository contains a complete example in `src/routes`.

### `printPdf`

| Option             | Description                                                                      |
| ------------------ | -------------------------------------------------------------------------------- |
| `url`              | Address of Elliot.                                                               |
| `apiKey`           | API key of Elliot. Only call `printPdf` on the server, so the key stays private. |
| `offline`          | Prints without network access. Default: `true`                                   |
| `compressionLevel` | From 1 (best quality) to 5 (smallest file). Not compressed by default.           |
| `timeout`          | How long Elliot can take to print, in milliseconds.                              |
| `signal`           | An `AbortSignal` that stops waiting for the PDF.                                 |

It throws an `ElliotError` with the `status` and message of Elliot if the document can't be printed.

### Printing with the queue

`printPdf` waits for the PDF. For large documents, or many at once, add them to the queue of Elliot and collect them later. Elliot needs Redis for that.

```ts
import { collectPdf, queuePdf, watchPdfJob } from 'elliot-svelte/api';

const elliot = { url: ELLIOT_URL, apiKey: ELLIOT_API_KEY };
const id = await queuePdf(html, elliot);

for await (const { state, error } of watchPdfJob(id, elliot)) {
	if (state === 'failed') throw new Error(error);
}

const pdf = await collectPdf(id, elliot);
```

| Function                   | Description                                                                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `queuePdf(html, options)`  | Returns the id of the job. Has the same options as `printPdf`, and `callbackUrl`.                                                                            |
| `getPdfJob(id, options)`   | Returns the current `state`, and the `error` if the job has failed.                                                                                          |
| `watchPdfJob(id, options)` | Returns every new state until the job is `completed` or `failed`.                                                                                            |
| `collectPdf(id, options)`  | Returns the PDF and removes it from Elliot. With `keep: true` it can be collected again. Elliot removes jobs after a while either way, see `PERSIST_PERIOD`. |

- Everybody who is logged in could ask for any id. Save the id together with the user, and check it before you return a state or a PDF.
- With `callbackUrl`, Elliot sends a `POST` request with `{ jobId, state, error }` when the job is completed or has failed. The request has no signature, so put a secret into the address and ask for the state with `getPdfJob` before you rely on it.

### `PrintPreview`

Shows the document in an `<iframe>` without access to your app, and accepts all other attributes of an `<iframe>`. Use `src` with an endpoint that returns `createPreviewResponse`. It sets a content security policy for the document, so yours can stay strict as long as it allows `frame-src 'self'`.

You can also pass the document itself as `html`. Then the policy of the page around it applies and has to allow inline scripts and styles.

### `renderPrintable` and the plugin

| Name                                  | Description                                                                                                                        |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `allowedOrigins` of `renderPrintable` | Other hosts that styles, fonts and images can be loaded from, such as `https://fonts.googleapis.com`. Everything else is an error. |
| `routes` of `printable`               | Directories in `src/routes` with printable pages. Default: `['(print)']`                                                           |

### Good to know

- Scripts are removed, because the page is finished when it is rendered. `onMount` does not run, and neither do the hooks in the `config` of `PrintableDocument`. A script with the attribute `keep` stays in the document.
- Load all data in `load` and await it there. With `{#await}` in the page itself, the document contains the loading text, and `renderPrintable` can't notice it.
- Paged.js ignores media queries for screen sizes, such as `md:` in Tailwind. Use `print:` or no variant at all.
- A table row moves to the next page if it has no space left. To keep rows with several lines together too, use `break-inside: avoid`. A row can't be higher than a page.
- `<iframe>`, `<video>`, `<audio>`, `<object>` and SVG symbols from other files are not supported and throw an error.
- Printable pages can't be prerendered.

## Links to a document

Paged.js replaces the content of the whole page. Open documents with a full page load, for example with `data-sveltekit-reload` on the link.
