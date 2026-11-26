import { currentCreator, digest, fail, json, randomId, rateLimit, safeText, sameOrigin, slugify } from '../_lib.js';

const MAX_SLIP_BYTES = 3 * 1024 * 1024;
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export async function onRequestPost({ request, env }) {
  if (!await sameOrigin(request)) return fail('คำขอไม่ถูกต้อง', 403);
  const contentLength = Number(request.headers.get('Content-Length') || 0);
  if (contentLength > MAX_SLIP_BYTES + 256 * 1024) return fail('คำขอมีขนาดใหญ่เกินไป', 413);
  if (await rateLimit(request, env, 'donate', 8, 900000)) return fail('ส่งรายการถี่เกินไป กรุณารอสักครู่', 429);
  const form = await request.formData().catch(() => null);
  if (!form) return fail('กรุณาส่งข้อมูลและสลิปอีกครั้ง');
  const slug = slugify(form.get('slug'));
  const creator = await env.DB.prepare('SELECT id, promptpay, clip_prices FROM creators WHERE slug = ? LIMIT 1').bind(slug).first();
  if (!creator) return fail('ไม่พบหน้าครีเอเตอร์', 404);
  if (!creator.promptpay) return fail('ครีเอเตอร์ยังไม่ได้ตั้งค่าพร้อมเพย์', 409);
  const name = safeText(form.get('name'), 30);
  const message = safeText(form.get('message'), 150);
  const anonymous = form.get('anonymous') === '1' ? 1 : 0;
  const amount = Number(form.get('amount'));
  const clipUrl = safeText(form.get('clip_url'), 300);
  const clipStart = Number(form.get('clip_start_sec') || 0);
  const clipSeconds = Number(form.get('clip_seconds') || 0);
  const clipAudioOnly = form.get('clip_audio_only') === '1' ? 1 : 0;
  const slip = form.get('slip');
  if (!name) return fail('กรุณาใส่ชื่อที่แสดง');
  if (!Number.isSafeInteger(amount) || amount < 10 || amount > 50000) return fail('ยอดโดเนทต้องอยู่ระหว่าง 10 ถึง 50,000 บาท');
  if (clipUrl) {
    let parsed;
    try { parsed = new URL(clipUrl); } catch { return fail('ลิงก์คลิปไม่ถูกต้อง'); }
    if (parsed.protocol !== 'https:' || !['youtube.com','www.youtube.com','youtu.be','m.youtube.com','tiktok.com','www.tiktok.com','vm.tiktok.com'].includes(parsed.hostname)) return fail('รองรับลิงก์ YouTube หรือ TikTok เท่านั้น');
    if (![5, 10, 15, 30].includes(clipSeconds) || !Number.isSafeInteger(clipStart) || clipStart < 0 || clipStart > 86400) return fail('ช่วงคลิปไม่ถูกต้อง');
    let prices = { 5: 10, 10: 30, 15: 80, 30: 120 };
    try { prices = { ...prices, ...JSON.parse(creator.clip_prices || '{}') }; } catch {}
    if (amount < Number(prices[clipSeconds])) return fail(`คลิป ${clipSeconds} วินาทีต้องโดเนทอย่างน้อย ${prices[clipSeconds]} บาท`);
  }
  if (!(slip instanceof File) || !TYPES.has(slip.type) || slip.size < 64 || slip.size > MAX_SLIP_BYTES) return fail('แนบสลิปเป็น JPG, PNG หรือ WebP ขนาดไม่เกิน 3 MB');
  const bytes = new Uint8Array(await slip.arrayBuffer());
  const signature = Array.from(bytes.slice(0, 12)).map(x => x.toString(16).padStart(2, '0')).join('');
  const validSignature = (slip.type === 'image/jpeg' && signature.startsWith('ffd8ff')) ||
    (slip.type === 'image/png' && signature.startsWith('89504e470d0a1a0a')) ||
    (slip.type === 'image/webp' && signature.startsWith('52494646') && signature.slice(16, 24) === '57454250');
  if (!validSignature) return fail('ไฟล์ที่แนบไม่ใช่ภาพตามชนิดที่ระบุ');
  const slipHash = await digest(bytes);
  const duplicate = await env.DB.prepare('SELECT id FROM donations WHERE creator_id = ? AND slip_hash = ? LIMIT 1').bind(creator.id, slipHash).first();
  if (duplicate) return fail('สลิปนี้ถูกส่งเข้าระบบแล้ว', 409);
  const id = randomId();
  const ext = slip.type === 'image/jpeg' ? 'jpg' : slip.type === 'image/png' ? 'png' : 'webp';
  const key = `${creator.id}/${id}.${ext}`;
  try {
    await env.SLIPS.put(key, bytes, { httpMetadata: { contentType: slip.type, cacheControl: 'private, no-store' }, customMetadata: { donationId: id } });
    await env.DB.prepare('INSERT INTO donations (id, creator_id, donor_name, donor_anonymous, message, amount, slip_key, slip_hash, clip_url, clip_start_sec, clip_seconds, clip_audio_only, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, creator.id, name, anonymous, message, amount, key, slipHash, clipUrl || null, clipUrl ? clipStart : null, clipUrl ? clipSeconds : null, clipAudioOnly, 'pending').run();
  } catch {
    await env.SLIPS.delete(key).catch(() => {});
    return fail('บันทึกรายการไม่สำเร็จ กรุณาลองใหม่', 503);
  }
  return json({ ok: true, donationId: id, status: 'pending', message: 'ส่งรายการแล้ว รอครีเอเตอร์ตรวจสอบยอดโอน' }, 201);
}

export async function onRequestGet({ request, env }) {
  const creator = await currentCreator(request, env);
  if (!creator) return fail('กรุณาเข้าสู่ระบบ', 401);
  const url = new URL(request.url);
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get('limit') || 50)));
  const status = url.searchParams.get('status');
  const allowed = new Set(['pending', 'approved', 'rejected']);
  const query = allowed.has(status)
    ? env.DB.prepare('SELECT id, donor_name, donor_anonymous, message, amount, status, clip_url, clip_start_sec, clip_seconds, clip_audio_only, created_at, reviewed_at FROM donations WHERE creator_id = ? AND status = ? ORDER BY created_at DESC LIMIT ?').bind(creator.id, status, limit)
    : env.DB.prepare('SELECT id, donor_name, donor_anonymous, message, amount, status, clip_url, clip_start_sec, clip_seconds, clip_audio_only, created_at, reviewed_at FROM donations WHERE creator_id = ? ORDER BY created_at DESC LIMIT ?').bind(creator.id, limit);
  const rows = await query.all();
  return json({ donations: rows.results });
}
