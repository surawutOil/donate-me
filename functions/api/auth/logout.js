import { cookieValue, digest, fail, json, sameOrigin, sessionCookie } from '../../_lib.js';

export async function onRequestPost({ request, env }) {
  if (!await sameOrigin(request)) return fail('คำขอไม่ถูกต้อง', 403);
  const token = cookieValue(request, 'gv_session');
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await digest(token)).run();
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
}
