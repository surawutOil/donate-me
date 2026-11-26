import { bodyJson, digest, fail, hashPassword, json, randomId, rateLimit, safeText, sameOrigin, sessionCookie, slugify } from '../../_lib.js';

const DAY = 60 * 60 * 24;

export async function onRequestPost({ request, env }) {
  if (!await sameOrigin(request)) return fail('คำขอไม่ถูกต้อง', 403);
  if (await rateLimit(request, env, 'register', 5, 86400000)) return fail('ทำรายการบ่อยเกินไป กรุณาลองใหม่ภายหลัง', 429);

  const data = await bodyJson(request);
  if (!data) return fail('ข้อมูลไม่ถูกต้อง');

  const name = safeText(data.name, 40);
  const handle = safeText(data.handle, 40);
  const cleanHandle = handle.replace(/^@/, '').trim();
  const slug = slugify(data.slug || cleanHandle);
  const password = String(data.password || '');
  if (!name || !cleanHandle || slug.length < 3 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return fail('กรุณากรอกชื่อครีเอเตอร์ ชื่อผู้ใช้ และลิงก์ภาษาอังกฤษ a-z ตัวเลข หรือขีดกลางอย่างน้อย 3 ตัวอักษร');
  }
  if (password.length < 12 || password.length > 128) return fail('รหัสผ่านต้องมี 12 ถึง 128 ตัวอักษร');

  const salt = crypto.randomUUID() + crypto.randomUUID();
  const id = randomId();
  const passwordHash = await hashPassword(password, salt);
  const token = randomId() + randomId();
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO creators (id, slug, name, handle, password_salt, password_hash) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(id, slug, name, handle.startsWith('@') ? handle : '@' + handle, salt, passwordHash),
      env.DB.prepare('INSERT INTO sessions (token_hash, creator_id, expires_at) VALUES (?, ?, ?)')
        .bind(await digest(token), id, Date.now() + DAY * 7 * 1000)
    ]);
  } catch (error) {
    if (/UNIQUE constraint failed/i.test(String(error?.message || error))) {
      return fail('ลิงก์นี้ถูกใช้แล้ว หากเป็นบัญชีของคุณให้ไปที่แท็บเข้าสู่ระบบ', 409);
    }
    return fail('ระบบบันทึกบัญชียังไม่พร้อม กรุณาลองใหม่ภายหลัง', 503);
  }

  return json({ creator: { id, slug, name, handle: handle.startsWith('@') ? handle : '@' + handle } }, 201, {
    'Set-Cookie': sessionCookie(token, DAY * 7)
  });
}