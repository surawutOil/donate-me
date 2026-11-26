import { json, slugify } from '../../../_lib.js';

export async function onRequestGet({ params, env }) {
  const slug = slugify(params.slug);
  const creator = await env.DB.prepare('SELECT id FROM creators WHERE slug = ? LIMIT 1').bind(slug).first();
  if (!creator) return json({ error: 'ไม่พบครีเอเตอร์' }, 404);
  const result = await env.DB.prepare("SELECT CASE WHEN donor_anonymous = 1 THEN 'ไม่ระบุชื่อ' ELSE donor_name END AS donor_name, SUM(amount) AS amount, COUNT(*) AS donation_count FROM donations WHERE creator_id = ? AND status = 'approved' GROUP BY CASE WHEN donor_anonymous = 1 THEN 'ไม่ระบุชื่อ' ELSE donor_name END ORDER BY amount DESC LIMIT 10").bind(creator.id).all();
  return json({ leaderboard: result.results }, 200, { 'Cache-Control': 'no-store' });
}
