import { currentCreator, fail } from '../../_lib.js';

const csv = value => {
  let text = String(value ?? '');
  if (/^[\s\u0000-\u001f]*[=+@\-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
};

export async function onRequestGet({ request, env }) {
  const creator = await currentCreator(request, env);
  if (!creator) return fail('กรุณาเข้าสู่ระบบ', 401);
  const url = new URL(request.url);
  const start = url.searchParams.get('from');
  const end = url.searchParams.get('to');
  const result = await env.DB.prepare(`SELECT donor_name, message, amount, status, created_at
    FROM donations WHERE creator_id = ? AND (? = '' OR created_at >= ?) AND (? = '' OR created_at <= ?)
    ORDER BY created_at DESC`).bind(creator.id, start || '', start || '', end || '', end || '').all();
  const lines = [['วันที่เวลา','ชื่อผู้สนับสนุน','ข้อความ','จำนวนเงิน (บาท)','สถานะ'], ...result.results.map(row => [row.created_at, row.donor_name, row.message, row.amount, row.status])];
  const body = '\ufeff' + lines.map(line => line.map(csv).join(',')).join('\r\n');
  return new Response(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="goodvibes-donations.csv"', 'Cache-Control': 'private, no-store' } });
}
