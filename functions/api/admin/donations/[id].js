import { currentCreator, fail, json, sameOrigin } from '../../../_lib.js';

export async function onRequestPatch({ request, params, env }) {
  if (!await sameOrigin(request)) return fail('คำขอไม่ถูกต้อง', 403);
  const creator = await currentCreator(request, env);
  if (!creator) return fail('กรุณาเข้าสู่ระบบ', 401);
  const data = await request.json().catch(() => null);
  const status = data?.status;
  if (!['approved', 'rejected'].includes(status)) return fail('สถานะไม่ถูกต้อง');
  const result = await env.DB.prepare("UPDATE donations SET status = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ? AND creator_id = ? AND status = 'pending'")
    .bind(status, params.id, creator.id).run();
  if (!result.meta.changes) return fail('ไม่พบรายการ หรือรายการนี้ถูกตรวจแล้ว', 404);
  return json({ ok: true, status });
}
