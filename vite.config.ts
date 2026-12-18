import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import devtoolsJson from 'vite-plugin-devtools-json';
import { defineConfig } from 'vitest/config';

import { printable } from './src/lib/vite/index.js';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit({ adapter: adapter() }), printable(), devtoolsJson()],
	test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000, hookTimeout: 120_000 }
});
