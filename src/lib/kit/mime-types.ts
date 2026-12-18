const types: Record<string, string> = {
	avif: 'image/avif',
	css: 'text/css',
	gif: 'image/gif',
	ico: 'image/x-icon',
	jpeg: 'image/jpeg',
	jpg: 'image/jpeg',
	js: 'text/javascript',
	otf: 'font/otf',
	png: 'image/png',
	svg: 'image/svg+xml',
	ttf: 'font/ttf',
	webp: 'image/webp',
	woff: 'font/woff',
	woff2: 'font/woff2'
};

export function getMimeType(path: string): string {
	return types[path.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream';
}
