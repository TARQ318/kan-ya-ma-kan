export const BOT_PROTECTED_PATHS = ['/api/auth/sign-up/email', '/api/auth/sign-in/email'];

type Handler = (request: Request) => Promise<Response>;

/** Runs `isBot` for POSTs to the protected paths and answers 403 BOT_DETECTED instead of calling the handler. */
export function guardBots(handler: Handler, isBot: () => Promise<boolean>): Handler {
  return async (request) => {
    const { pathname } = new URL(request.url);
    if (request.method === 'POST' && BOT_PROTECTED_PATHS.includes(pathname) && (await isBot())) {
      return Response.json({ code: 'BOT_DETECTED', message: 'Request blocked' }, { status: 403 });
    }
    return handler(request);
  };
}

/**
 * Vercel BotID verdict. Off Vercel (local `next dev`/`next start`, CI) BotID cannot run —
 * in production mode it throws "VERCEL_OIDC_TOKEN is not set" — so we skip it there.
 */
export async function vercelBotCheck(): Promise<boolean> {
  if (process.env.VERCEL !== '1') return false;
  const { checkBotId } = await import('botid/server');
  return (await checkBotId()).isBot;
}
