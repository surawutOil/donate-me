import { currentCreator, fail, json } from '../../_lib.js';

export async function onRequestGet({ request, env }) {
  const creator = await currentCreator(request, env);
  if (!creator) return fail('กรุณาเข้าสู่ระบบ', 401);
  const [totals, pending, top, latest] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS donation_count, COALESCE(SUM(amount), 0) AS amount FROM donations WHERE creator_id = ? AND status = 'approved'").bind(creator.id).first(),
    env.DB.prepare("SELECT COUNT(*) AS count FROM donations WHERE creator_id = ? AND status = 'pending'").bind(creator.id).first(),
    env.DB.prepare("SELECT CASE WHEN donor_anonymous = 1 THEN 'ไม่ระบุชื่อ' ELSE donor_name END AS donor_name, SUM(amount) AS amount, COUNT(*) AS donation_count FROM donations WHERE creator_id = ? AND status = 'approved' GROUP BY CASE WHEN donor_anonymous = 1 THEN 'ไม่ระบุชื่อ' ELSE donor_name END ORDER BY amount DESC LIMIT 10").bind(creator.id).all(),
    env.DB.prepare("SELECT id, donor_name, donor_anonymous, message, amount, status, clip_url, clip_start_sec, clip_seconds, clip_audio_only, created_at FROM donations WHERE creator_id = ? ORDER BY created_at DESC LIMIT 25").bind(creator.id).all(),
  ]);
  return json({ totals, pending: Number(pending?.count || 0), leaderboard: top.results, donations: latest.results, creator: { name: creator.name, slug: creator.slug, goalTitle: creator.goal_title, goalTarget: creator.goal_target, theme: creator.theme } });
}
