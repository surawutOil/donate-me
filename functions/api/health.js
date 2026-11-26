import { json } from '../_lib.js';

export async function onRequestGet({ env }) {
  if (!env.DB || !env.SLIPS) return json({ ok: false, ready: false, missing: ['DB', 'SLIPS'].filter(k => !env[k]) }, 503);
  try {
    await env.DB.prepare('SELECT 1').first();
    return json({ ok: true, ready: true });
  } catch {
    return json({ ok: false, ready: false, error: 'Database is unavailable' }, 503);
  }
}
