# GoodVibes Donate

หน้าโดเนทภาษาไทยพร้อม Creator Studio, API สำหรับบัญชีครีเอเตอร์, รายการโดเนท, เป้าหมาย, ประวัติ CSV และ Overlay สำหรับ OBS ใช้ Cloudflare Pages Functions และ D1 เป็น backend โดยเก็บสลิปใน D1 แบบ private เพื่อเริ่มใช้ได้โดยไม่เปิด subscription ของ R2

## สถานะ

- GitHub Pages ใช้แสดงตัวอย่างหน้าเว็บเท่านั้น เพราะไม่รัน Pages Functions
- ระบบบัญชีและ API ต้องเปิดใช้งานบน Cloudflare Pages พร้อม D1 binding ชื่อ `DB`
- สลิปรับเป็น JPG, PNG หรือ WebP ขนาดไม่เกิน 1.3 MB และเก็บเป็น private BLOB ใน D1
- การตรวจยอดเงินจริงยังเป็นแบบ manual: สลิปเข้าแถวรอตรวจและครีเอเตอร์ต้องตรวจยอดในแอปธนาคารก่อนยืนยัน
- ยังไม่เชื่อมผู้ให้บริการตรวจสลิป, API/OAuth ของ YouTube/Twitch/TikTok, หรือบัญชีและการอ่านแชตจริง

## ตั้งค่า Cloudflare Pages

1. เชื่อม repository `surawutOil/donate-me` กับ Cloudflare Pages โดยตั้ง build command ว่าง และ output directory เป็น `.`
2. สร้าง D1 database แล้วเพิ่ม binding ใน Pages project โดยตั้ง variable `DB`
3. สร้าง schema จากไฟล์ `migrations/0001_core.sql` ใน D1 Console หรือใช้ Wrangler
4. เปิด `/api/health` ตรวจว่าตอบ `{"ok":true,"ready":true}` แล้วสมัครครีเอเตอร์ที่ `/dashboard.html`

Cloudflare Pages Functions อ่าน D1 binding จาก project settings ตามชื่อ `DB` โดยตรง ดูคู่มือ [Pages Functions bindings](https://developers.cloudflare.com/pages/functions/bindings/)

## เส้นทางหลัก

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/creator/:slug`, `POST /api/donations`
- `GET /api/donations`, `PATCH /api/admin/donations/:id`, `GET /api/admin/slip/:id`
- `GET/PUT /api/admin/settings`, `GET /api/admin/summary`, `GET /api/admin/export`
- `GET /api/overlay/:slug`, `GET /api/overlay/:slug/leaderboard`

รหัสผ่าน hash ด้วย PBKDF2; session cookie เป็น HttpOnly/Secure/SameSite=Strict; เก็บสลิปแบบ private ใน D1, กันสลิปซ้ำด้วย SHA-256, ตรวจชนิดไฟล์และจำกัดขนาด พร้อมจำกัดความถี่ตาม IP ที่ถูก hash

## เปิดเว็บสถิติโดยตรง

`index.html` คือหน้าโดเนท, `dashboard.html` คือ Creator Studio, `overlay.html?creator=<slug>` คือ overlay สำหรับ Browser Source ใน OBS

