#!/usr/bin/env node
/**
 * Typer Studio — Stripe Webhook & Auto-Delivery Server (zero external dependencies)
 * Env:
 *   PORT=8080
 *   STRIPE_SECRET_KEY=sk_live_... (or sk_test_...)
 *   STRIPE_WEBHOOK_SECRET=whsec_...
 *   TOKEN_SECRET=random-secret-for-download-tokens
 */
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 8080);
const STRIPE_KEY = (process.env.STRIPE_SECRET_KEY || '').trim();
const WH_SECRET = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
const TOKEN_SECRET = process.env.TOKEN_SECRET || crypto.randomBytes(32).toString('hex');
const ORDERS_FILE = path.join(ROOT, 'tools', 'orders.json');

const FREE = new Set(['typewriter-starter', 'lyric-lite', 'capybara-free']);
const PAID = ['neon-code', 'night-terminal', 'shop-promo', 'sfx-capcut-pack', 'viral-quotes', 'lofi-loops', 'capybara-pastel', 'capy-study-goodnotes', 'capy-wallpaper', 'capy-affirmation-cards', 'tri-color-oled'];
const LINK_MAP = {
  '6oUeV612EeQN2WVeOxcIE01': 'neon-code',
  'fZucMYh1C6khapn49TcIE00': 'night-terminal',
  '14AdR2cLm24155349TcIE02': 'shop-promo',
  '28EdR29za4c9553cGpcIE03': 'bundle'
};
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.md': 'text/markdown; charset=utf-8',
  '.wav': 'audio/wav', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8'
};

function loadOrders() {
  try { return JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf8')); } catch { return {}; }
}
function saveOrders(o) {
  fs.mkdirSync(path.dirname(ORDERS_FILE), { recursive: true });
  fs.writeFileSync(ORDERS_FILE, JSON.stringify(o, null, 2));
}

function signToken(products) {
  const payload = Buffer.from(JSON.stringify({ p: products, exp: Date.now() + 30 * 86400e3 })).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return payload + '.' + sig;
}
function verifyToken(tok) {
  if (!tok || !tok.includes('.')) return null;
  const [payload, sig] = tok.split('.');
  const expSig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  if (sig.length !== expSig.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expSig))) return null;
  const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  return data.exp > Date.now() ? data.p : null;
}

function verifyStripeSig(rawBody, sigHeader) {
  if (!WH_SECRET || !sigHeader) return false;
  let t = ''; const v1s = [];
  for (const part of sigHeader.split(',')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim(), v = part.slice(idx + 1).trim();
    if (k === 't') t = v;
    else if (k === 'v1') v1s.push(v);
  }
  if (!t || !v1s.length || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const expected = crypto.createHmac('sha256', WH_SECRET).update(t + '.' + rawBody).digest('hex');
  return v1s.some(v => v.length === expected.length && crypto.timingSafeEqual(Buffer.from(v), Buffer.from(expected)));
}

function stripeGet(apiPath) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'api.stripe.com', path: apiPath, method: 'GET',
      headers: { Authorization: 'Bearer ' + STRIPE_KEY }
    }, res => {
      let d = ''; res.on('data', c => d += c);
      res.on('end', () => {
        try { const j = JSON.parse(d); res.statusCode < 300 ? resolve(j) : reject(new Error(j.error?.message || d)); }
        catch (e) { reject(e); }
      });
    });
    req.on('error', reject); req.end();
  });
}

function resolveProduct(session) {
  if (session.amount_total >= 9900) return 'bundle';
  const ref = session.client_reference_id || session.metadata?.product_id || '';
  if (ref && PAID.includes(ref) && session.amount_total >= 3900) return ref;
  const pl = session.payment_link || '';
  for (const [k, v] of Object.entries(LINK_MAP)) if (pl.includes(k) && v !== 'bundle') return v;
  return 'neon-code';
}

function readBody(req) {
  return new Promise(resolve => {
    const chunks = []; req.on('data', c => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });
}

function sendJson(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  // 1. Stripe Webhook
  if (req.method === 'POST' && url.pathname === '/api/webhook') {
    const raw = await readBody(req);
    if (!verifyStripeSig(raw, req.headers['stripe-signature'])) return sendJson(res, 400, { error: 'invalid signature' });
    const ev = JSON.parse(raw);
    if (ev.type === 'checkout.session.completed' || ev.type === 'checkout.session.async_payment_succeeded') {
      const s = ev.data.object;
      if (s.payment_status === 'paid') {
        const orders = loadOrders();
        orders[s.id] = { product: resolveProduct(s), email: s.customer_details?.email || '', ts: Date.now() };
        saveOrders(orders);
      }
    }
    return sendJson(res, 200, { received: true });
  }

  // 1b. Unlock via issued code (TrueMoney manual flow)
  if (req.method === 'POST' && url.pathname === '/api/unlock-code') {
    const raw = await readBody(req);
    let code = ''; try { code = (JSON.parse(raw).code || '').trim().toUpperCase().replace(/\s+/g, ''); } catch {}
    if (!code) return sendJson(res, 400, { error: 'missing code' });
    const h = crypto.createHash('sha256').update(code).digest('hex');
    let hashes = {};
    try {
      const csrc = fs.readFileSync(path.join(ROOT, 'codes.js'), 'utf8');
      const m = csrc.match(/=\s*(\{[\s\S]*\});/);
      if (m) hashes = JSON.parse(m[1]);
    } catch {}
    const pid = hashes[h];
    if (!pid) return sendJson(res, 403, { error: 'invalid code' });
    const unlocked = pid === 'bundle' ? [...PAID, 'bundle'] : [pid];
    return sendJson(res, 200, { ok: true, pid, unlocked, token: signToken(unlocked) });
  }

  // 1c. Restore library from signed backup token
  if (req.method === 'GET' && url.pathname === '/api/restore') {
    const allowed = verifyToken(url.searchParams.get('token') || '');
    if (!allowed) return sendJson(res, 403, { error: 'invalid or expired token' });
    return sendJson(res, 200, { ok: true, unlocked: allowed });
  }

  // 2. Verify Checkout Session on Redirect
  if (req.method === 'GET' && url.pathname === '/api/verify') {
    const sid = url.searchParams.get('session_id') || '';
    if (!sid) return sendJson(res, 400, { error: 'missing session_id' });
    let orders = loadOrders();
    let rec = orders[sid];
    if (!rec && STRIPE_KEY) {
      try {
        const s = await stripeGet('/v1/checkout/sessions/' + encodeURIComponent(sid));
        if (s.payment_status === 'paid') {
          rec = { product: resolveProduct(s), email: s.customer_details?.email || '', ts: Date.now() };
          orders[sid] = rec; saveOrders(orders);
        }
      } catch (e) { return sendJson(res, 400, { error: e.message }); }
    }
    if (!rec) return sendJson(res, 402, { error: 'not paid yet' });
    const unlocked = rec.product === 'bundle' ? [...PAID, 'bundle'] : [rec.product];
    return sendJson(res, 200, { ok: true, unlocked, token: signToken(unlocked) });
  }

const zlib = require('zlib');
const CRC_TBL = new Uint32Array(256).map((_, n) => {
  let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); return c >>> 0;
});
function crc32(buf) {
  let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC_TBL[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0;
}
function makeZip(entries) {
  const locals = [], centrals = []; let offset = 0;
  for (const { name, data } of entries) {
    const nb = Buffer.from(name, 'utf8'), raw = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
    const comp = zlib.deflateRawSync(raw), crc = crc32(raw);
    const lh = Buffer.alloc(30 + nb.length);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6);
    lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nb.length, 26); nb.copy(lh, 30);
    locals.push(lh, comp);
    const ch = Buffer.alloc(46 + nb.length);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nb.length, 28);
    ch.writeUInt32LE(offset, 42); nb.copy(ch, 46);
    centrals.push(ch); offset += lh.length + comp.length;
  }
  const cd = Buffer.concat(centrals), eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cd.length, 12); eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, eocd]);
}

  // 3b. ZIP Package Download (Thai How-to Guide + SKILL.md + any WAV/PNG assets)
  const zm = url.pathname.match(/^\/api\/bundle\/([a-z-]+)\.zip$/);
  if (req.method === 'GET' && zm) {
    const id = zm[1];
    if (!FREE.has(id)) {
      const allowed = verifyToken(url.searchParams.get('token') || '');
      if (!allowed || (!allowed.includes(id) && !allowed.includes('bundle'))) return sendJson(res, 403, { error: 'forbidden' });
    }
    const dir = path.join(ROOT, 'skills_pack', id);
    if (!fs.existsSync(dir)) return sendJson(res, 404, { error: 'not found' });
    const entries = [];
    for (const f of fs.readdirSync(dir)) {
      const out = f === 'README_GUIDE.md' ? '01_วิธีใช้งาน_อ่านก่อน.txt'
        : f === 'SKILL.md' ? '02_SKILL_สำหรับวางใน_AI.md'
        : f;
      entries.push({ name: out, data: fs.readFileSync(path.join(dir, f)) });
    }
    const zipBuf = makeZip(entries);
    const nice = 'TyperStudio-' + id.replace(/(^|-)([a-z])/g, (_, a, b) => a + b.toUpperCase()) + '.zip';
    res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="' + nice + '"', 'Content-Length': zipBuf.length });
    return res.end(zipBuf);
  }

  // 3. Protected Skill Delivery (.md, .wav, .png)
  const m = url.pathname.match(/^\/api\/skill\/([a-z-]+)\/(SKILL\.md|README_GUIDE\.md|[a-z_]+\.(?:wav|png))$/);
  if (req.method === 'GET' && m) {
    const [, id, file] = m;
    if (!FREE.has(id)) {
      const allowed = verifyToken(url.searchParams.get('token') || '');
      if (!allowed || (!allowed.includes(id) && !allowed.includes('bundle'))) return sendJson(res, 403, { error: 'forbidden' });
    }
    const fp = path.join(ROOT, 'skills_pack', id, file);
    if (!fs.existsSync(fp)) return sendJson(res, 404, { error: 'not found' });
    const niceName = file === 'SKILL.md' ? 'TyperStudio-' + id.replace(/(^|-)([a-z])/g, (_, a, b) => a + b.toUpperCase()) + '.md'
      : file === 'README_GUIDE.md' ? 'TyperStudio-' + id + '-Guide.md'
      : 'TyperStudio-' + file;
    const hdrs = { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' };
    if (url.searchParams.get('dl') === '1') hdrs['Content-Disposition'] = 'attachment; filename="' + niceName + '"';
    res.writeHead(200, hdrs);
    return fs.createReadStream(fp).pipe(res);
  }

  // 4. Static files (block direct unauthenticated access to paid skills_pack)
  let rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  const full = path.normalize(path.join(ROOT, rel));
  if (!full.startsWith(ROOT)) return sendJson(res, 403, { error: 'forbidden' });
  const paidMatch = rel.match(/^\/skills_pack\/([a-z-]+)\//);
  if (paidMatch && !FREE.has(paidMatch[1])) return sendJson(res, 403, { error: 'use /api/skill with token' });
  if (rel.startsWith('/tools/')) return sendJson(res, 403, { error: 'forbidden' });
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) return sendJson(res, 404, { error: 'not found' });
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
});

if (require.main === module) server.listen(PORT, () => console.log('Typer Studio server on :' + PORT));
module.exports = { server, verifyStripeSig, signToken, verifyToken };
