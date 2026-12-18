import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	ELLIOT_URL: { schema: (value) => value || 'http://localhost:3000' },
	ELLIOT_API_KEY: { schema: (value) => value || '' }
});
