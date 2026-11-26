import { bodyJson, digest, fail, hashPassword, json, rateLimit, sameOrigin, sessionCookie } from '../../_lib.js';

const WEEK = 60 * 60 * 24 * 7;

export async function onRequestPost({ request, env }) {
  if (!await sameOrigin(request)) return fail('คำขอไม่ถูกต้อง', 403);
  if (await rateLimit(request, env, 'login', 10, 900000)) return fail('ลองเข้าสู่ระบบบ่อยเกินไป กรุณารอ 15 นาที', 429);
  const data = await bodyJson(request);
  if (!data) return fail('ข้อมูลไม่ถูกต้อง');
  const slug = String(data.slug || '').trim().toLowerCase();
  const password = String(data.password || '');
  if (password.length > 128) return fail('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 401);
  const creator = await env.DB.prepare('SELECT id, slug, name, handle, password_salt, password_hash FROM creators WHERE slug = ? LIMIT 1').bind(slug).first();
  if (!creator || await hashPassword(password, creator.password_salt) !== creator.password_hash) return fail('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 401);
  const token = crypto.randomUUID() + crypto.randomUUID();
  await env.DB.prepare('INSERT INTO sessions (token_hash, creator_id, expires_at) VALUES (?, ?, ?)')
    .bind(await digest(token), creator.id, Date.now() + WEEK * 1000).run();
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(Date.now()).run();
  return json({ creator: { id: creator.id, slug: creator.slug, name: creator.name, handle: creator.handle } }, 200, { 'Set-Cookie': sessionCookie(token, WEEK) });
}
