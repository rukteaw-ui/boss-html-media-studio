/* app.js — Studio engine (ไม่ต้องแก้ไฟล์นี้ ให้แก้ config.js) */
const CFG = window.STUDIO_CONFIG;
const FONTS = ["Prompt", "Kanit", "Mitr"];
const SIZES = { "9:16": [1080, 1920], "16:9": [1920, 1080] };
const $ = (s) => document.querySelector(s);
let tl = null, clock = null;

/* ---------- Zero-Price guard: ลบราคา/ตัวเลขราคาทุกรูปแบบ ---------- */
function zeroPrice(s) {
  return String(s || "")
    .replace(/(ราคา|เพียง|แค่|เริ่มต้น)?\s*[฿$]\s*[\d,.]+/gi, "")
    .replace(/[\d,.]+\s*(฿|\$|บาท|บ\.|thb|baht|\.-|฿\.-)/gi, "")
    .replace(/ราคา|฿|บาท|\bTHB\b|\bbaht\b/gi, "")
    .replace(/[ \t]{2,}/g, " ").trim();
}

function shade(hex, amt) { // amt -1..1
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const toast = (m) => { const t = $("#toast"); t.textContent = m; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 2200); };

/* ---------- Render ---------- */
function render() {
  if (tl) tl.kill();
  clearInterval(clock);
  const [w, h] = SIZES[CFG.ratio];
  const st = $("#stage");
  st.style.width = w + "px"; st.style.height = h + "px";
  const cls = CFG.ratio === "9:16" ? "p" : "l";
  if (CFG.activeTemplate === "A") renderA(st, cls); else renderB(st, cls);
  fit();
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("on", b.dataset.t === CFG.activeTemplate));
  tl.repeat(-1).repeatDelay(1.2).play(0);
}

function renderA(st, cls) {
  const c = CFG.A;
  const badges = c.badges.map(zeroPrice).filter(Boolean);
  st.innerHTML = `<div class="A ${cls}" style="--th:${c.themeColor};--tx:${c.textColor};--font:'${c.font}'">
    <div class="shop">${esc(zeroPrice(c.shopName))}</div>
    <div class="imgbox ${c.image ? "has" : ""}">${c.image ? `<img src="${c.image}">` : "ลากรูปสินค้ามาวางที่นี่"}</div>
    <div class="head">${esc(zeroPrice(c.headline))}</div>
    <div class="sub">${esc(zeroPrice(c.subline))}</div>
    <div class="badges">${badges.map((b) => `<span class="badge">${esc(b)}</span>`).join("")}</div>
  </div>`;
  tl = gsap.timeline();
  tl.from(".A .shop", { x: -200, opacity: 0, duration: .5 })
    .from(".A .imgbox", { scale: .6, opacity: 0, duration: .7, ease: "back.out(1.7)" }, "-=.2")
    .from(".A .head", { y: 80, opacity: 0, duration: .6, ease: "power3.out" }, "-=.3")
    .from(".A .sub", { opacity: 0, duration: .4 })
    .from(".A .badge", { scale: 0, stagger: .15, duration: .4, ease: "back.out(2)" })
    .to({}, { duration: 1 });
}

function renderB(st, cls) {
  const c = CFG.B;
  const lines = [c.line1, c.line2].map(zeroPrice);
  st.innerHTML = `<div class="B ${cls}" style="--tx:${c.textColor};--ac:${c.accentColor};--font:'${c.font}';--gr:${c.grain}">
    <div class="bg"></div><div class="grain"></div><div class="scan"></div><div class="vig"></div>
    <div class="corner c1"></div><div class="corner c2"></div><div class="corner c3"></div><div class="corner c4"></div>
    <div class="hud rec"><i></i>REC</div><div class="hud cam">${esc(c.channel)}</div>
    <div class="hud ts" id="ts"></div>
    <div class="lines">${lines.map((l) => `<div class="ln">${esc(l)}</div>`).join("")}</div>
  </div>`;
  const tick = () => { $("#ts").textContent = new Date().toISOString().replace("T", "  ").slice(0, 19); };
  tick(); clock = setInterval(tick, 1000);
  tl = gsap.timeline();
  tl.fromTo(".B .ln", { y: 120, opacity: 0, scale: 1.3 }, { y: 0, opacity: 1, scale: 1, duration: .55, ease: "bounce.out", stagger: 1.0 }, .6)
    .to(".B .ln", { x: () => gsap.utils.random(-8, 8), duration: .05, repeat: 5, yoyo: true, stagger: .1 }, 2.4)
    .to(".B .rec i", { opacity: 0, duration: .4, repeat: 7, yoyo: true }, 0)
    .to(".B .grain", { x: "+=40", y: "-=30", duration: .1, repeat: 40, yoyo: true, ease: "steps(1)" }, 0)
    .to({}, { duration: Math.max(c.duration, 4) - 0.1 });
}

function fit() {
  const [w, h] = SIZES[CFG.ratio];
  const v = $("#view"), s = Math.min((v.clientWidth - 40) / w, (v.clientHeight - 40) / h);
  const sc = $("#scaler");
  sc.style.width = w * s + "px"; sc.style.height = h * s + "px";
  $("#stage").style.transform = `scale(${s})`; $("#stage").style.transformOrigin = "0 0";
}
addEventListener("resize", fit);

/* ---------- Panel ---------- */
const fld = (label, html) => `<div><label>${label}</label>${html}</div>`;
const fontSel = (id, v) => `<select id="${id}">${FONTS.map((f) => `<option ${f === v ? "selected" : ""}>${f}</option>`).join("")}</select>`;

function panel() {
  const p = $("#panel"), a = CFG.A, b = CFG.B;
  const common = `
    ${fld("อัตราส่วน", `<select id="ratio"><option ${CFG.ratio === "9:16" ? "selected" : ""}>9:16</option><option ${CFG.ratio === "16:9" ? "selected" : ""}>16:9</option></select>`)}`;
  const exp = `
    <button id="png">⬇ Export PNG (ความละเอียดเต็ม)</button>
    <button id="vid" class="alt">🎥 Export วิดีโอ (.webm)</button>
    <button id="cfg" class="warn">📋 คัดลอก config ปัจจุบัน</button>`;
  if (CFG.activeTemplate === "A") {
    p.innerHTML = `${common}
      <div class="zp">🚫 Zero-Price: เทมเพลตนี้ไม่มีช่องราคา และระบบลบข้อความราคาให้อัตโนมัติ</div>
      ${fld("ชื่อร้าน", `<input type="text" id="shopName" value="${esc(a.shopName)}">`)}
      ${fld("พาดหัว (Headline)", `<textarea id="headline">${esc(a.headline)}</textarea>`)}
      ${fld("บรรทัดรอง", `<input type="text" id="subline" value="${esc(a.subline)}">`)}
      ${fld("ป้ายจุดเด่น (1 บรรทัด/ป้าย)", `<textarea id="badges">${esc(a.badges.join("\n"))}</textarea>`)}
      <div class="row">${fld("สีธีม", `<input type="color" id="themeColor" value="${a.themeColor}">`)}${fld("สีตัวหนังสือ", `<input type="color" id="textColor" value="${a.textColor}">`)}</div>
      ${fld("ฟอนต์", fontSel("font", a.font))}
      <div id="drop">🖼 ลากรูปสินค้ามาวาง หรือคลิกเลือกไฟล์<input type="file" id="file" accept="image/*" hidden></div>
      ${exp}`;
    ["shopName", "headline", "subline", "themeColor", "textColor", "font"].forEach((k) => $("#" + k).oninput = (e) => { a[k] = e.target.value; render(); });
    $("#badges").oninput = (e) => { a.badges = e.target.value.split("\n"); render(); };
    const drop = $("#drop"), file = $("#file");
    const load = (f) => { if (!f || !f.type.startsWith("image/")) return; const r = new FileReader(); r.onload = () => { a.image = r.result; render(); }; r.readAsDataURL(f); };
    drop.onclick = () => file.click(); file.onchange = () => load(file.files[0]);
    ["dragover", "dragenter"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
    drop.addEventListener("dragleave", () => drop.classList.remove("over"));
    drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); load(e.dataTransfer.files[0]); });
    $("#view").addEventListener("dragover", (e) => e.preventDefault());
    $("#view").addEventListener("drop", (e) => { e.preventDefault(); load(e.dataTransfer.files[0]); });
  } else {
    p.innerHTML = `${common}
      ${fld("บรรทัดที่ 1", `<input type="text" id="line1" value="${esc(b.line1)}">`)}
      ${fld("บรรทัดที่ 2", `<input type="text" id="line2" value="${esc(b.line2)}">`)}
      ${fld("ชื่อกล้อง", `<input type="text" id="channel" value="${esc(b.channel)}">`)}
      <div class="row">${fld("สีตัวหนังสือ", `<input type="color" id="textColor" value="${b.textColor}">`)}${fld("สี REC/เงา", `<input type="color" id="accentColor" value="${b.accentColor}">`)}</div>
      ${fld("ฟอนต์", fontSel("font", b.font))}
      ${fld("ฟิล์มเกรน", `<input type="range" id="grain" min="0" max="0.5" step="0.01" value="${b.grain}">`)}
      ${fld("ความยาวคลิป (วินาที)", `<input type="text" id="duration" value="${b.duration}">`)}
      ${exp}`;
    ["line1", "line2", "channel", "textColor", "accentColor", "font", "grain"].forEach((k) => $("#" + k).oninput = (e) => { b[k] = e.target.value; render(); });
    $("#duration").oninput = (e) => { b.duration = Math.max(2, +e.target.value || 5); render(); };
  }
  $("#ratio").onchange = (e) => { CFG.ratio = e.target.value; render(); };
  $("#png").onclick = exportPNG; $("#vid").onclick = exportVideo;
  $("#cfg").onclick = () => { navigator.clipboard.writeText("window.STUDIO_CONFIG = " + JSON.stringify(CFG, null, 2) + ";"); toast("คัดลอกแล้ว"); };
}

document.querySelectorAll(".tab").forEach((t) => t.onclick = () => { CFG.activeTemplate = t.dataset.t; panel(); render(); });

/* ---------- Export ---------- */
async function snap(scale) {
  const [w, h] = SIZES[CFG.ratio];
  await document.fonts.ready;
  return html2canvas($("#stage"), {
    width: w, height: h, scale, backgroundColor: "#000", useCORS: true,
    onclone: (d) => { const s = d.getElementById("stage"); s.style.transform = "none"; d.getElementById("scaler").style.cssText = `width:${w}px;height:${h}px`; }
  });
}
function save(url, name) { const a = document.createElement("a"); a.href = url; a.download = name; a.click(); }
const stamp = () => `${CFG.activeTemplate}_${CFG.ratio.replace(":", "x")}_${Date.now()}`;

async function syncToInboxOrDownload(dataUrl, fallbackUrl, name) {
  try {
    const res = await fetch("http://localhost:8765/api/export-to-inbox", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename: name, data: dataUrl })
    });
    if (res.ok) {
      const out = await res.json();
      if (out && out.ok) {
        toast(`✅ ส่ง ${name} เข้า 0. INBOX เรียบร้อย`);
        return true;
      }
    }
  } catch (_) {}
  save(fallbackUrl || dataUrl, name);
  toast(`💾 บันทึก ${name} ลงเครื่องแล้ว (เปิด Command Center เพื่อส่งเข้า 0. INBOX อัตโนมัติ)`);
  return false;
}

async function exportPNG() {
  toast("กำลังเรนเดอร์ PNG...");
  tl.pause(tl.duration() - 0.05);
  const c = await snap(1);
  const dataUrl = c.toDataURL("image/png");
  await syncToInboxOrDownload(dataUrl, dataUrl, `thumb_${stamp()}.png`);
  tl.play(0);
}

async function exportVideo() {
  const FPS = 12, dur = Math.min(tl.duration(), CFG.activeTemplate === "B" ? Math.max(CFG.B.duration, 4) : tl.duration());
  const [w, h] = SIZES[CFG.ratio], sc = 0.5;
  const out = document.createElement("canvas"); out.width = w * sc; out.height = h * sc;
  const ctx = out.getContext("2d");
  const rec = new MediaRecorder(out.captureStream(FPS), { mimeType: "video/webm", videoBitsPerSecond: 6e6 });
  const chunks = []; rec.ondataavailable = (e) => chunks.push(e.data);
  const done = new Promise((r) => rec.onstop = r);
  tl.pause(); tl.repeat(0); rec.start();
  const n = Math.floor(dur * FPS);
  for (let i = 0; i <= n; i++) {
    const t0 = performance.now();
    tl.time(i / FPS);
    const c = await snap(sc);
    ctx.drawImage(c, 0, 0, out.width, out.height);
    toast(`เรนเดอร์วิดีโอ ${Math.round(i / n * 100)}%`);
    const wait = 1000 / FPS - (performance.now() - t0);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  }
  rec.stop(); await done;
  const blob = new Blob(chunks, { type: "video/webm" });
  const dataUrl = await new Promise((resolve) => {
    const r = new FileReader();
    r.onloadend = () => resolve(r.result);
    r.readAsDataURL(blob);
  });
  await syncToInboxOrDownload(dataUrl, URL.createObjectURL(blob), `clip_${stamp()}.webm`);
  render();
}

panel(); render();
