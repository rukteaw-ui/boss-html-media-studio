# Typer Studio Store — Upgrade & Expansion Blueprint (V2+)

สกิลสำหรับต่อยอดร้าน `03_SKILL_STORE` ในเวอร์ชันถัดไป (เพิ่มสินค้าใหม่, ตั้งราคา 49/59 บาท, ผูก Stripe Payment Link ใหม่)

## วิธีเพิ่มสินค้าหรือราคาใหม่ (เช่น 49฿ / 59฿)
1. **สร้างไฟล์สินค้า:** วาง `SKILL.md`, `README_GUIDE.md` และไฟล์แนบ (`.wav` / `.png`) ใน `skills_pack/<product-id>/`
2. **หลังบ้าน (`server.js`):**
   - เพิ่ม `<product-id>` ใน `PAID`
   - ถ้ามีลิงก์ Stripe ใหม่ ให้เพิ่ม `'<รหัสลิงก์>': '<product-id>'` ใน `LINK_MAP` (ระบบจะแยกรายการตามลิงก์และราคาให้ตรงกันอัตโนมัติ)
3. **หน้าบ้าน (`index.html`):**
   - เพิ่มรายการใน `PRODUCTS` (ตั้ง `price: 49` หรือ `59`, `cat: 'video'` หรือ `'assets'`, และใส่ลิงก์ `stripe`)
   - เพิ่มคำอธิบายภาษาไทย/อังกฤษใน `I18N.th.desc` และ `I18N.en.desc` และตัวอย่างวนภาษาใน `CARD_LOOP`
   - ถ้าใช้ TrueMoney QR ด้วย ให้ใส่รูป QR ยอดนั้นใน `assets/payment/qr-<ราคา>.png` แล้วเพิ่มใน `SHOP.qr`
4. **ตัวออกรหัส (`tools/make_code.py`):** เพิ่ม `<product-id>` ใน `PRODUCTS`
5. **ทดสอบและขึ้นเว็บจริง:** ตรวจ syntax และยิงทดสอบ Webhook → `/api/verify` → `/api/skill/...` แล้ว push ขึ้น `main` (Render จะอัปเดตให้อัตโนมัติ)
