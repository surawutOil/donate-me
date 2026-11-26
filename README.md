# GoodVibes Donate

หน้าโดเนทภาษาไทยพร้อม Creator Studio, API สำหรับบัญชีครีเอเตอร์, รายการโดเนท, เป้าหมาย, ประวัติ CSV และ Overlay สำหรับ OBS ใช้ Cloudflare Pages Functions, D1 และ R2 เป็น backend

## สถานะ

- GitHub Pages ใช้แสดงตัวอย่างหน้าเว็บเท่านั้น เพราะไม่รัน Pages Functions
- ระบบบัญชีและ API ต้องเปิดใช้งานบน Cloudflare Pages พร้อม D1 binding ชื่อ `DB` และ R2 binding ชื่อ `SLIPS`
- การตรวจยอดเงินจริงยังเป็นแบบ manual: สลิปเข้าแถวรอตรวจและครีเอเตอร์ต้องตรวจยอดในแอปธนาคารก่อนยืนยัน
- ยังไม่เชื่อมผู้ให้บริการตรวจสลิป, API/OAuth ของ YouTube/Twitch/TikTok, หรือบัญชีและการอ่านแชตจริง

## ตั้งค่า Cloudflare Pages

1. เชื่อม repository `surawutOil/donate-me` กับ Cloudflare Pages โดยตั้ง build command ว่าง และ output directory เป็น `.`
2. สร้าง D1 database ชื่อ `goodvibes-donate` และ R2 bucket ชื่อ `goodvibes-donate-slips`
3. เพิ่ม bindings ใน Pages project: D1 variable `DB`, R2 variable `SLIPS` แล้ว deploy ใหม่
4. ใช้ Wrangler เพื่อสร้าง schema: `npx wrangler d1 execute goodvibes-donate --remote --file=migrations/0001_core.sql`
5. เปิด `/api/health` ตรวจว่าตอบ `{"ok":true,"ready":true}` แล้วสมัครครีเอเตอร์ที่ `/dashboard.html`

Cloudflare Pages Functions อ่าน bindings จาก project settings ตามชื่อ `DB` และ `SLIPS` โดยตรง ดูคู่มือ [Pages Functions bindings](https://developers.cloudflare.com/pages/functions/bindings/)

## เส้นทางหลัก

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/creator/:slug`, `POST /api/donations`
- `GET /api/donations`, `PATCH /api/admin/donations/:id`, `GET /api/admin/slip/:id`
- `GET/PUT /api/admin/settings`, `GET /api/admin/summary`, `GET /api/admin/export`
- `GET /api/overlay/:slug`, `GET /api/overlay/:slug/leaderboard`

รหัสผ่าน hash ด้วย PBKDF2; session cookie เป็น HttpOnly/Secure/SameSite=Strict; เก็บสลิปใน R2 แบบ private, กันสลิปซ้ำด้วย SHA-256, ตรวจชนิดไฟล์และจำกัดขนาด พร้อมจำกัดความถี่ตาม IP ที่ถูก hash

## เปิดเว็บสถิติโดยตรง

`index.html` คือหน้าโดเนท, `dashboard.html` คือ Creator Studio, `overlay.html?creator=<slug>` คือ overlay สำหรับ Browser Source ใน OBS

