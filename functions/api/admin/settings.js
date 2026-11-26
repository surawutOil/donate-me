import { currentCreator, fail, json, safeText, sameOrigin } from '../../_lib.js';

export async function onRequestGet({ request, env }) {
  const creator = await currentCreator(request, env);
  if (!creator) return fail('กรุณาเข้าสู่ระบบ', 401);
  return json({ creator });
}

export async function onRequestPut({ request, env }) {
  if (!await sameOrigin(request)) return fail('คำขอไม่ถูกต้อง', 403);
  const creator = await currentCreator(request, env);
  if (!creator) return fail('กรุณาเข้าสู่ระบบ', 401);
  let data;
  try { data = await request.json(); } catch { return fail('ข้อมูลไม่ถูกต้อง'); }
  const name = safeText(data.name, 40);
  const handleRaw = safeText(data.handle, 40);
  const handle = handleRaw.startsWith('@') ? handleRaw : `@${handleRaw}`;
  const promptpay = String(data.promptpay || '').replace(/\D/g, '');
  const target = Number(data.goalTarget || 0);
  const goalTitle = safeText(data.goalTitle || '', 80) || 'เป้าหมายของเรา';
  const blockedWords = safeText(data.blockedWords || '', 500);
  const ttsEnabled = data.ttsEnabled === false ? 0 : 1;
  const clipPrices = {};
  for (const seconds of [5, 10, 15, 30]) {
    const price = Number(data.clipPrices?.[seconds] ?? ({ 5: 10, 10: 30, 15: 80, 30: 120 })[seconds]);
    if (!Number.isSafeInteger(price) || price < 1 || price > 50000) return fail(`ราคาคลิป ${seconds} วินาทีไม่ถูกต้อง`);
    clipPrices[seconds] = price;
  }
  const allowedThemes = new Set(['sakura', 'stars', 'galaxy', 'halloween', 'snow', 'neon', 'ocean', 'sunset', 'candy', 'aurora']);
  const theme = allowedThemes.has(data.theme) ? data.theme : 'sakura';
  if (!name || !handleRaw) return fail('กรุณากรอกชื่อครีเอเตอร์และชื่อผู้ใช้');
  if (promptpay && ![10, 13].includes(promptpay.length)) return fail('พร้อมเพย์ต้องเป็นเบอร์โทร 10 หลักหรือเลขบัตร 13 หลัก');
  if (!Number.isSafeInteger(target) || target < 0 || target > 100000000) return fail('ยอดเป้าหมายไม่ถูกต้อง');
  await env.DB.prepare('UPDATE creators SET name = ?, handle = ?, promptpay = ?, goal_title = ?, goal_target = ?, theme = ?, blocked_words = ?, tts_enabled = ?, clip_prices = ? WHERE id = ?')
    .bind(name, handle, promptpay, goalTitle, target, theme, blockedWords, ttsEnabled, JSON.stringify(clipPrices), creator.id).run();
  return json({ ok: true });
}
