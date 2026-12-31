# BVM COMPUTER — แอปมือถือ (ลูกค้า)

แอป React Native + Expo (SDK 58, Expo Router) ใช้ API เดียวกับเว็บหน้าร้าน (`Backend-web`, `/api/public`)

## ฟีเจอร์

- หน้าแรก: สินค้าขายดี, ค้นหาสินค้า
- หมวดหมู่ → รายการสินค้า (เรียงราคา/ขายดี, กรองยี่ห้อ) → หน้าสินค้า (รูปทุกรูป, ตารางสเปค)
- ตะกร้า (เก็บไว้ในเครื่อง) → สั่งซื้อ (ที่อยู่จัดส่ง, วิธีจัดส่ง, QR พร้อมเพย์ / เก็บเงินปลายทาง)
- ชำระเงิน QR พร้อมเพย์ + แนบสลิป (ย่อรูปก่อนส่ง), เช็กสถานะทุก 15 วินาที
- AI จัดสเปค (แชทเดียวกับหน้าเว็บ)
- หน้าตาเหมือนเว็บหน้าร้าน: สีแดง/กรมท่า, โลโก้ BVM COMPUTER, แบนเนอร์, การ์ดโปรโมชั่น, แบนเนอร์หมวดสินค้า
- บัญชี: เข้าสู่ระบบ / สมัครสมาชิก, คำสั่งซื้อของฉัน, รายละเอียดคำสั่งซื้อ

## รัน

1. เปิด backend ก่อน: `cd Backend-web && npm run dev` (port 8080)
2. ```bash
   cd mobile-app
   npm install
   npx expo start
   ```
3. ติดตั้งแอป **Expo Go** บนมือถือ แล้วสแกน QR ที่ขึ้นใน terminal
   มือถือกับคอมต้องอยู่ Wi-Fi เดียวกัน

แอปจะเรียก backend ที่ `http://<IP ของคอมที่รัน expo>:8080` ให้เอง
ถ้า backend อยู่ที่อื่น ให้สร้างไฟล์ `mobile-app/.env.local`:

```
EXPO_PUBLIC_API_URL=https://your-backend.example.com
```

ถ้ามือถือเชื่อมต่อไม่ได้ ให้อนุญาต Node.js ใน Windows Firewall (port 8080 และ 8081)

## การล็อกอิน

แอปส่ง header `X-Client: mobile` ตอนล็อกอิน/สมัคร backend จึงส่ง token กลับมาใน body
แอปเก็บ token ใน SecureStore แล้วส่งเป็น `Authorization: Bearer` ทุกครั้ง
(เว็บยังใช้ cookie httpOnly เหมือนเดิม)

## ตรวจโค้ด

```bash
npm run typecheck
```

ดูในเบราว์เซอร์ได้ด้วย `npx expo start --web` (backend ต้องอนุญาต origin นั้นใน `CORS_ORIGIN`)
