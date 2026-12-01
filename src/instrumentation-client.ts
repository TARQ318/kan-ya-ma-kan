import { initBotId } from 'botid/client/core';

// Vercel BotID: attaches a challenge to these requests. Its scripts are served only on Vercel deployments
// (NEXT_PUBLIC_VERCEL_ENV is set there automatically); elsewhere loading them fails and blocks the request.
if (process.env.NEXT_PUBLIC_VERCEL_ENV) {
  initBotId({
    protect: [
      { path: '/api/auth/sign-up/email', method: 'POST' },
      { path: '/api/auth/sign-in/email', method: 'POST' },
    ],
  });
}
