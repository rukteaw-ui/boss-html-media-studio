# คู่มือเปิดใช้งานระบบส่งมอบอัตโนมัติ (Stripe Webhook + Auto-Delivery)

## 1. รันเซิร์ฟเวอร์
ต้องรันบนโฮสต์ที่รองรับ Node.js (เช่น Render, Railway, Fly.io, VPS) ด้วยคำสั่ง:
```bash
node server.js
```
ตั้งค่า Environment Variables ดังนี้:
- `PORT`: พอร์ตของเซิร์ฟเวอร์ (ค่าเริ่มต้น `8080`)
- `STRIPE_SECRET_KEY`: `sk_live_...` จาก Stripe Dashboard → Developers → API keys
- `STRIPE_WEBHOOK_SECRET`: `whsec_...` จากขั้นตอนที่ 2
- `TOKEN_SECRET`: สตริงสุ่มยาวๆ สำหรับเซ็น token ดาวน์โหลด

## 2. ตั้ง Stripe Webhook
1. ไปที่ **Stripe Dashboard → Developers → Webhooks → Add endpoint**
2. **Endpoint URL:** `https://<โดเมนของคุณ>/api/webhook`
3. **Events to listen to:** เลือก
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded` (สำหรับ PromptPay)
4. คัดลอก **Signing secret (`whsec_...`)** ไปใส่ใน `STRIPE_WEBHOOK_SECRET`

## 3. ตั้ง Redirect หลังจ่ายเงินใน Payment Links ทั้ง 4 ตัว
เปิดแท็บ **After payment** ของแต่ละ Payment Link แล้วเลือก:
**"Don't show confirmation page" → "Redirect customers to your website"**
ใส่ URL:
```
https://<โดเมนของคุณ>/index.html?session_id={CHECKOUT_SESSION_ID}
```
เมื่อจ่ายเสร็จ Stripe จะส่งลูกค้ากลับมาที่เว็บ เซิร์ฟเวอร์จะตรวจสอบกับ Stripe API / Webhook แล้วปลดล็อกสกิลให้ดาวน์โหลดทันทีโดยไม่ต้องอนุมัติด้วยมือ
