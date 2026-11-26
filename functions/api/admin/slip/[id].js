import { currentCreator, fail } from '../../../_lib.js';

export async function onRequestGet({ request, params, env }) {
  const creator = await currentCreator(request, env);
  if (!creator) return fail('กรุณาเข้าสู่ระบบ', 401);
  const row = await env.DB.prepare('SELECT slip_blob, slip_content_type FROM donations WHERE id = ? AND creator_id = ?').bind(params.id, creator.id).first();
  if (!row?.slip_blob) return fail('ไม่พบสลิป', 404);
  const headers = new Headers({
    'Content-Type': row.slip_content_type || 'application/octet-stream',
    'Content-Length': String(row.slip_blob.byteLength),
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': 'inline; filename="donation-slip"',
  });
  return new Response(row.slip_blob, { headers });
}
