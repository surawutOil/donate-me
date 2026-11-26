import { json, slugify } from '../../_lib.js';

export async function onRequestGet({ request, params, env }) {
  const slug = slugify(params.slug);
  const creator = await env.DB.prepare('SELECT id, name, goal_title, goal_target, theme, blocked_words, tts_enabled FROM creators WHERE slug = ? LIMIT 1').bind(slug).first();
  if (!creator) return json({ error: 'ไม่พบครีเอเตอร์' }, 404);
  const url = new URL(request.url);
  const cursor = url.searchParams.get('after') || '1970-01-01 00:00:00';
  const cursorId = url.searchParams.get('after_id') || '';
  const [stats, events] = await Promise.all([
    env.DB.prepare("SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS donors FROM donations WHERE creator_id = ? AND status = 'approved'").bind(creator.id).first(),
    env.DB.prepare("SELECT id, CASE WHEN donor_anonymous = 1 THEN 'ไม่ระบุชื่อ' ELSE donor_name END AS donor_name, message, amount, clip_url, clip_start_sec, clip_seconds, clip_audio_only, reviewed_at AS created_at FROM donations WHERE creator_id = ? AND status = 'approved' AND reviewed_at IS NOT NULL AND (reviewed_at > ? OR (reviewed_at = ? AND id > ?)) ORDER BY reviewed_at ASC, id ASC LIMIT 20").bind(creator.id, cursor, cursor, cursorId).all(),
  ]);
  const blocked = String(creator.blocked_words || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  const sanitizedEvents = events.results.map(event => {
    const message = String(event.message || '');
    const hidden = blocked.some(word => message.toLowerCase().includes(word));
    return { ...event, message: hidden ? 'ข้อความนี้ถูกซ่อนโดยตัวกรอง' : message };
  });
  return json({ creator: { name: creator.name, goalTitle: creator.goal_title, goalTarget: creator.goal_target, theme: creator.theme, ttsEnabled: Boolean(creator.tts_enabled) }, stats, events: sanitizedEvents }, 200, { 'Cache-Control': 'no-store' });
}
