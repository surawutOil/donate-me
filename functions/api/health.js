import { json } from '../_lib.js';

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ ok: false, ready: false, missing: ['DB'] }, 503);
  try {
    const required = ['creators', 'sessions', 'rate_limits', 'donations'];
    const row = await env.DB.prepare(
      'SELECT name FROM sqlite_master WHERE type = ? AND name IN (?,?,?,?)'
    ).bind('table', ...required).all();
    const present = new Set((row.results || []).map(table => table.name));
    const missing = required.filter(name => !present.has(name));
    if (missing.length) return json({ ok: false, ready: false, missing }, 503);
    return json({ ok: true, ready: true });
  } catch {
    return json({ ok: false, ready: false, error: 'Database is unavailable' }, 503);
  }
}
