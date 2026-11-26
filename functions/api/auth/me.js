import { currentCreator, fail, json } from '../../_lib.js';

export async function onRequestGet({ request, env }) {
  const creator = await currentCreator(request, env);
  if (!creator) return fail('กรุณาเข้าสู่ระบบ', 401);
  return json({ creator });
}
