import { disableEmailKind, verifyUnsubscribeToken } from '@/lib/notify/unsubscribe';

function appBase(request: Request): string {
  return process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin;
}

function redirectTo(request: Request, status: 'ok' | 'invalid'): Response {
  const url = new URL('/berhenti-langganan', appBase(request));
  url.searchParams.set('status', status);
  return new Response(null, {
    status: 303,
    headers: { Location: url.toString(), 'Cache-Control': 'private, no-store' },
  });
}

async function applyToken(request: Request): Promise<boolean> {
  const token = new URL(request.url).searchParams.get('token');
  const payload = verifyUnsubscribeToken(token);
  if (!payload) return false;
  try {
    await disableEmailKind(payload.userId, payload.kind);
    return true;
  } catch {
    return false;
  }
}

/** One-click link: the token is never echoed; the page only sees `status`. */
export async function GET(request: Request): Promise<Response> {
  return redirectTo(request, (await applyToken(request)) ? 'ok' : 'invalid');
}

/** `List-Unsubscribe-Post` endpoint. */
export async function POST(request: Request): Promise<Response> {
  const ok = await applyToken(request);
  return new Response(null, {
    status: ok ? 204 : 400,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
