import { json, slugify } from '../../_lib.js';

export async function onRequestGet({ params, env }) {
  const slug = slugify(params.slug);
  const creator = await env.DB.prepare('SELECT id, slug, name, handle, promptpay, goal_title, goal_target, theme, clip_prices FROM creators WHERE slug = ? LIMIT 1').bind(slug).first();
  if (!creator) return json({ error: 'ไม่พบหน้าครีเอเตอร์นี้' }, 404);
  const stats = await env.DB.prepare("SELECT COUNT(DISTINCT donor_name) AS count, COALESCE(SUM(amount), 0) AS total FROM donations WHERE creator_id = ? AND status = 'approved'").bind(creator.id).first();
  const recent = await env.DB.prepare("SELECT id, CASE WHEN donor_anonymous = 1 THEN 'ไม่ระบุชื่อ' ELSE donor_name END AS donor_name, message, amount, created_at FROM donations WHERE creator_id = ? AND status = 'approved' ORDER BY created_at DESC LIMIT 5").bind(creator.id).all();
  const leaderboard = await env.DB.prepare("SELECT CASE WHEN donor_anonymous = 1 THEN 'ไม่ระบุชื่อ' ELSE donor_name END AS donor_name, SUM(amount) AS total, COUNT(*) AS donations FROM donations WHERE creator_id = ? AND status = 'approved' GROUP BY CASE WHEN donor_anonymous = 1 THEN 'ไม่ระบุชื่อ' ELSE donor_name END ORDER BY total DESC LIMIT 10").bind(creator.id).all();
  let clipPrices = { 5: 10, 10: 30, 15: 80, 30: 120 };
  try { clipPrices = { ...clipPrices, ...JSON.parse(creator.clip_prices || '{}') }; } catch {}
  delete creator.id;delete creator.clip_prices;
  return json({ creator: { ...creator, clipPrices }, stats, recent: recent.results, leaderboard: leaderboard.results });
}
