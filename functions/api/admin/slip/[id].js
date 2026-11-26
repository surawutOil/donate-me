import { currentCreator, fail } from '../../../_lib.js';

export async function onRequestGet({ request, params, env }) {
  const creator = await currentCreator(request, env);
  if (!creator) return fail('กรุณาเข้าสู่ระบบ', 401);
  const row = await env.DB.prepare('SELECT slip_key FROM donations WHERE id = ? AND creator_id = ?').bind(params.id, creator.id).first();
  if (!row?.slip_key) return fail('ไม่พบสลิป', 404);
  const object = await env.SLIPS.get(row.slip_key);
  if (!object) return fail('ไฟล์สลิปไม่อยู่ในพื้นที่จัดเก็บ', 404);
  const headers = new Headers({
    'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream',
    'Content-Length': String(object.size),
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': 'inline; filename="donation-slip"',
  });
  return new Response(object.body, { headers });
}
