const encoder = new TextEncoder();

export function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

export function fail(message, status = 400) {
  return json({ error: message }, status);
}

export async function bodyJson(request) {
  try { return await request.json(); } catch { return null; }
}

export function randomId() {
  return crypto.randomUUID();
}

export function b64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

export async function digest(value) {
  const bytes = typeof value === 'string' ? encoder.encode(value) : value;
  return b64(await crypto.subtle.digest('SHA-256', bytes));
}

export async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: encoder.encode(salt), iterations: 210000, hash: 'SHA-256' }, key, 256);
  return b64(bits);
}

export function cookieValue(request, name) {
  const prefix = `${name}=`;
  const item = (request.headers.get('Cookie') || '').split(';').map(v => v.trim()).find(v => v.startsWith(prefix));
  if (!item) return '';
  try { return decodeURIComponent(item.slice(prefix.length)); } catch { return ''; }
}

export async function currentCreator(request, env) {
  const token = cookieValue(request, 'gv_session');
  if (!token) return null;
  const tokenHash = await digest(token);
  const session = await env.DB.prepare(
    `SELECT c.id, c.slug, c.name, c.handle, c.promptpay, c.goal_title, c.goal_target, c.theme, c.blocked_words, c.tts_enabled, c.clip_prices
       FROM sessions s JOIN creators c ON c.id = s.creator_id
      WHERE s.token_hash = ? AND s.expires_at > ? LIMIT 1`
  ).bind(tokenHash, Date.now()).first();
  return session || null;
}

export function sessionCookie(token, maxAge) {
  return `gv_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

export function slugify(value) {
  return String(value || '').normalize('NFKC').toLowerCase().trim().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
}

export async function sameOrigin(request) {
  const origin = request.headers.get('Origin');
  return Boolean(origin) && origin === new URL(request.url).origin;
}

export async function rateLimit(request, env, scope, max, windowMs) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const key = await digest(`${scope}:${ip}`);
  const now = Date.now();
  const start = Math.floor(now / windowMs) * windowMs;
  await env.DB.prepare(`INSERT INTO rate_limits (bucket_key, window_start, attempts) VALUES (?, ?, 1)
    ON CONFLICT(bucket_key) DO UPDATE SET
      attempts = CASE WHEN rate_limits.window_start = excluded.window_start THEN rate_limits.attempts + 1 ELSE 1 END,
      window_start = excluded.window_start`).bind(key, start).run();
  const row = await env.DB.prepare('SELECT attempts FROM rate_limits WHERE bucket_key = ?').bind(key).first();
  return Number(row?.attempts || 0) > max;
}

export function safeText(value, max) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}
