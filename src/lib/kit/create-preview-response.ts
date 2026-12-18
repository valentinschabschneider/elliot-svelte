const policy = [
	// The document contains everything it needs
	"default-src 'none'",
	'img-src data:',
	'font-src data:',
	"style-src 'unsafe-inline'",
	"script-src 'unsafe-inline'",
	"frame-ancestors 'self'",
	// Scripts run, but without access to the app and its cookies, also outside of an iframe
	'sandbox allow-scripts'
].join('; ');

/** Response with the result of `renderPrintable`, for the `src` of `PrintPreview`. */
export function createPreviewResponse(html: string): Response {
	return new Response(html, {
		headers: {
			'content-type': 'text/html; charset=utf-8',
			'content-security-policy': policy,
			'cache-control': 'private, no-store'
		}
	});
}
