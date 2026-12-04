// Dimuat sebagai skrip biasa agar situs bisa dibuka tanpa server.
// planet.js: planet realistis dengan dua bulan untuk menu Rangkuman, digambar di <canvas> tanpa gambar dari luar.
//   Permukaan (laut, benua, es kutub, awan) dibuat sekali dari noise 3D secara bertahap (requestIdleCallback),
//   lalu dipetakan ke bola dengan cahaya matahari, garis siang-malam, kilau laut, dan atmosfer.
//   Bulan abu-abu = UTS, bulan kemerahan = UAS; bulan di depan planet = ujian yang dipilih.
//   create(host) -> { setT(t), hit(clientX, clientY) }; t = 0 bulan UTS di depan, t = 1 bulan UAS di depan.
//   Planet berputar pelan hanya bila "Animasi latar" (body.gerak) menyala.
(function () {
  const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const norm = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };

  // ---------- Noise Perlin 3D; permutasi dari seed tetap agar planetnya selalu sama ----------
  const P = new Uint8Array(512);
  (() => {
    const p = Array.from({ length: 256 }, (_, i) => i);
    let s = 7;
    for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  })();
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  function grad(h, x, y, z) {
    h &= 15;
    const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return (h & 1 ? -u : u) + (h & 2 ? -v : v);
  }
  function noise(x, y, z) {
    const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
    const X = fx & 255, Y = fy & 255, Z = fz & 255;
    x -= fx; y -= fy; z -= fz;
    const u = fade(x), v = fade(y), w = fade(z);
    const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
    return lerp(
      lerp(lerp(grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z), u), lerp(grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1), u), lerp(grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1), u), v),
      w
    );
  }
  function fbm(x, y, z, oct) {
    let s = 0, a = .5;
    for (let i = 0; i < oct; i++) { s += a * noise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= .5; }
    return s;
  }

  // ---------- Tata letak (satuan maya 520x520) ----------
  const VB = 520, C = { x: 260, y: 270 }, R = 150, MR = 54;
  const O = { rx: 230, ry: 70, tilt: -16 * Math.PI / 180 };
  const FRONT = 35 * Math.PI / 180;
  const COS = Math.cos(O.tilt), SIN = Math.sin(O.tilt);
  const at = (th) => [C.x + O.rx * Math.cos(th) * COS - O.ry * Math.sin(th) * SIN, C.y + O.rx * Math.cos(th) * SIN + O.ry * Math.sin(th) * COS];
  const LIGHT = norm(-.62, -.34, .71);
  const HALF = norm(LIGHT[0], LIGHT[1], LIGHT[2] + 1);
  const AXIS = .38;

  // ---------- Tekstur permukaan planet (equirectangular, dibuat sekali secara bertahap) ----------
  const TW = 512, TH = 256;
  let TEX = null, waiting = [];
  function* makeTexture() {
    const col = new Uint8Array(TW * TH * 3), sea = new Uint8Array(TW * TH), cloud = new Uint8Array(TW * TH);
    const SEA = .03;
    for (let y = 0; y < TH; y++) {
      const lat = (.5 - (y + .5) / TH) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat), pole = Math.abs(lat) / (Math.PI / 2);
      for (let x = 0; x < TW; x++) {
        const lon = (x / TW) * 2 * Math.PI, px = cl * Math.cos(lon), py = sl, pz = cl * Math.sin(lon), i = y * TW + x;
        const e = fbm(px * 1.7 + 3.1, py * 1.7 - 1.7, pz * 1.7 + .4, 6);
        const grain = noise(px * 22, py * 22, pz * 22) * 10;
        let r, g, b;
        if (e < SEA) {
          const d = clamp((SEA - e) * 3.4, 0, 1);
          r = lerp(36, 5, d); g = lerp(104, 26, d); b = lerp(160, 84, d);
          sea[i] = 255;
        } else {
          const h = clamp((e - SEA) * 3.6, 0, 1), m = fbm(px * 2.4 - 5.2, py * 2.4 + 2.2, pz * 2.4 + 7.7, 3);
          const wet = clamp((m + .08 - pole * .2) * 3, 0, 1);
          r = lerp(170, 48, wet); g = lerp(140, 92, wet); b = lerp(92, 42, wet);
          const coast = clamp(1 - h * 14, 0, 1);
          r = lerp(r, 186, coast * .6); g = lerp(g, 168, coast * .6); b = lerp(b, 120, coast * .6);
          const mt = clamp((h - .4) * 1.8, 0, 1);
          r = lerp(r, 112, mt); g = lerp(g, 100, mt); b = lerp(b, 88, mt);
          r += grain; g += grain; b += grain * .6;
        }
        const ice = pole + fbm(px * 4, py * 4, pz * 4, 3) * .3;
        if (ice > .8) { const k = clamp((ice - .8) * 7, 0, 1); r = lerp(r, 232, k); g = lerp(g, 238, k); b = lerp(b, 245, k); sea[i] *= 1 - k; }
        col[i * 3] = clamp(r, 0, 255); col[i * 3 + 1] = clamp(g, 0, 255); col[i * 3 + 2] = clamp(b, 0, 255);
        const c = fbm(px * 2.6 + 9.1, py * 5.5 + 1.3, pz * 2.6 - 4.4, 5) + .1 * Math.cos(lat * 6);
        cloud[i] = clamp((c - .04) * 3, 0, .92) * 255;
      }
      yield;
    }
    return { col, sea, cloud };
  }
  function texture(done) {
    if (TEX) return done();
    waiting.push(done);
    if (waiting.length > 1) return;
    const job = makeTexture(), idle = window.requestIdleCallback || ((f) => setTimeout(f, 16));
    const run = (dl) => {
      const end = performance.now() + Math.max(4, Math.min(dl ? dl.timeRemaining() : 6, 12));
      let r;
      do r = job.next(); while (!r.done && performance.now() < end);
      if (!r.done) return idle(run, { timeout: 100 });
      TEX = r.value; waiting.forEach((f) => f()); waiting = [];
    };
    idle(run, { timeout: 300 });
  }

  // ---------- Bola planet: data per piksel dihitung sekali per ukuran ----------
  const sphCache = new Map();
  function sphere(D) {
    const c = D / 2, ca = Math.cos(AXIS), sa = Math.sin(AXIS);
    const idx = [], uB = [], r0 = [], r1 = [], fv = [], dif = [], spc = [], rim = [], al = [];
    for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
      const dx = (x + .5 - c) / c, dy = (y + .5 - c) / c, d = Math.hypot(dx, dy);
      if (d > 1 + 1.5 / c) continue;
      const nx = d > 1 ? dx / d : dx, ny = d > 1 ? dy / d : dy, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const px = nx * ca + ny * sa, py = -nx * sa + ny * ca;
      const lat = Math.asin(clamp(-py, -1, 1)), lon = Math.atan2(px, nz);
      const u = ((lon / (2 * Math.PI) + 1) * TW) % TW, v = clamp((.5 - lat / Math.PI) * TH - .5, 0, TH - 1.001), v0 = Math.floor(v);
      const l = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
      idx.push((y * D + x) * 4); uB.push(u); r0.push(v0 * TW); r1.push(Math.min(TH - 1, v0 + 1) * TW); fv.push(v - v0);
      dif.push(.02 + .98 * Math.pow(clamp((l + .06) / 1.06, 0, 1), 1.1));
      spc.push(Math.pow(Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]), 70) * .6);
      rim.push(Math.pow(1 - nz, 2.2) * clamp(l + .45, 0, 1));
      al.push(clamp((1 - d) * c + .5, 0, 1));
    }
    return {
      D, n: idx.length, idx: Int32Array.from(idx), uB: Float32Array.from(uB), r0: Int32Array.from(r0), r1: Int32Array.from(r1),
      fv: Float32Array.from(fv), dif: Float32Array.from(dif), spc: Float32Array.from(spc), rim: Float32Array.from(rim), al: Float32Array.from(al)
    };
  }

  function paint(s, out, rot, rotC, from, to) {
    const { col, sea, cloud } = TEX;
    for (let k = from; k < to; k++) {
      const f = s.fv[k], a0 = s.r0[k], a1 = s.r1[k];
      let u = s.uB[k] + rot; u -= Math.floor(u / TW) * TW;
      const u0 = u | 0, u1 = (u0 + 1) & (TW - 1), fu = u - u0;
      const w0 = (1 - fu) * (1 - f), w1 = fu * (1 - f), w2 = (1 - fu) * f, w3 = fu * f;
      const i0 = a0 + u0, i1 = a0 + u1, i2 = a1 + u0, i3 = a1 + u1;
      let r = col[i0 * 3] * w0 + col[i1 * 3] * w1 + col[i2 * 3] * w2 + col[i3 * 3] * w3;
      let g = col[i0 * 3 + 1] * w0 + col[i1 * 3 + 1] * w1 + col[i2 * 3 + 1] * w2 + col[i3 * 3 + 1] * w3;
      let b = col[i0 * 3 + 2] * w0 + col[i1 * 3 + 2] * w1 + col[i2 * 3 + 2] * w2 + col[i3 * 3 + 2] * w3;
      const wet = (sea[i0] * w0 + sea[i1] * w1 + sea[i2] * w2 + sea[i3] * w3) / 255;
      let uc = s.uB[k] + rotC; uc -= Math.floor(uc / TW) * TW;
      const c0 = uc | 0, c1 = (c0 + 1) & (TW - 1), fc = uc - c0;
      const cl = ((cloud[a0 + c0] * (1 - fc) + cloud[a0 + c1] * fc) * (1 - f) + (cloud[a1 + c0] * (1 - fc) + cloud[a1 + c1] * fc) * f) / 255;
      r += (240 - r) * cl; g += (244 - g) * cl; b += (248 - b) * cl;
      const df = s.dif[k], sp = s.spc[k] * wet * (1 - cl) * 255, rm = s.rim[k], o = s.idx[k];
      out[o] = r * df + sp + rm * 60; out[o + 1] = g * df + sp + rm * 140; out[o + 2] = b * df + sp + rm * 255; out[o + 3] = s.al[k] * 255;
    }
  }

  // ---------- Bulan berkawah (gambar diam, disimpan per jenis dan ukuran) ----------
  const CRATERS = (() => {
    let s = 11;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    return Array.from({ length: 34 }, () => {
      const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, q = Math.sqrt(1 - z * z);
      return [q * Math.cos(a), q * Math.sin(a), z, .05 + rnd() * rnd() * .3];
    });
  })();
  const moonCache = new Map();
  function moonImage(kind, D) {
    const key = kind + D;
    if (moonCache.has(key)) return moonCache.get(key);
    const cv = document.createElement("canvas");
    cv.width = cv.height = D;
    const g = cv.getContext("2d"), img = g.createImageData(D, D), out = img.data, c = D / 2;
    const base = kind === "uas" ? [186, 98, 64] : [172, 170, 164], off = kind === "uas" ? 40 : 0;
    for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) {
      const dx = (x + .5 - c) / c, dy = (y + .5 - c) / c, d = Math.hypot(dx, dy);
      if (d > 1 + 1.5 / c) continue;
      const nx = d > 1 ? dx / d : dx, ny = d > 1 ? dy / d : dy, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      let alb = .8 + fbm(nx * 3 + off, ny * 3, nz * 3, 4) * .4;
      alb *= 1 - .34 * clamp((fbm(nx * 1.4 + off + 5, ny * 1.4, nz * 1.4, 3) - .02) * 5, 0, 1);
      let mx = nx, my = ny, mz = nz;
      for (const [qx, qy, qz, rad] of CRATERS) {
        const cosA = nx * qx + ny * qy + nz * qz;
        if (cosA < Math.cos(rad * 1.3)) continue;
        const a = Math.acos(Math.min(1, cosA)) / rad;
        let tx = qx - nx * cosA, ty = qy - ny * cosA, tz = qz - nz * cosA;
        const tl = Math.hypot(tx, ty, tz) || 1;
        tx /= tl; ty /= tl; tz /= tl;
        const k = a < 1 ? .9 * a : -.7 * (1.3 - a) / .3;
        mx += tx * k; my += ty * k; mz += tz * k;
        alb *= a < 1 ? .88 + .12 * a : 1.05;
      }
      const ml = Math.hypot(mx, my, mz), l = (mx * LIGHT[0] + my * LIGHT[1] + mz * LIGHT[2]) / ml;
      const lb = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
      const sh = .02 + .98 * clamp(l, 0, 1) * clamp((lb + .06) * 5, 0, 1);
      const o = (y * D + x) * 4;
      out[o] = base[0] * alb * sh; out[o + 1] = base[1] * alb * sh; out[o + 2] = base[2] * alb * sh; out[o + 3] = clamp((1 - d) * c + .5, 0, 1) * 255;
    }
    g.putImageData(img, 0, 0);
    moonCache.set(key, cv);
    return cv;
  }

  // ---------- Satu adegan: planet + dua bulan di dalam host ----------
  function create(host) {
    const box = document.createElement("div");
    box.className = "pl-box";
    const cv = document.createElement("canvas");
    const tagUts = document.createElement("span");
    tagUts.className = "pl-tag";
    tagUts.setAttribute("data-moon", "uts");
    tagUts.textContent = "UTS";
    const tagUas = document.createElement("span");
    tagUas.className = "pl-tag";
    tagUas.setAttribute("data-moon", "uas");
    tagUas.textContent = "UAS";
    box.appendChild(cv);
    box.appendChild(tagUts);
    box.appendChild(tagUas);
    host.replaceChildren(box);

    const ctx = cv.getContext("2d");
    const tags = { uts: tagUts, uas: tagUas };
    const pcv = document.createElement("canvas"), pctx = pcv.getContext("2d");
    let S = 0, dpr = 1, K = 1, t = 0, sph = null, buf = null, ready = false, rot = 0, rotC = 0, pos = 0;

    function renderPlanet() {
      pos = 0;
      if (!TEX || !sph) return;
      paint(sph, buf.data, rot, rotC, 0, sph.n);
      finish();
    }
    function finish() {
      const W = pcv.width, off = (W - sph.D) >> 1;
      pctx.clearRect(0, 0, W, W);
      pctx.putImageData(buf, off, off);
      pctx.globalCompositeOperation = "destination-over";
      const cx = W / 2 + LIGHT[0] * sph.D * .03, cy = W / 2 + LIGHT[1] * sph.D * .03;
      const glow = pctx.createRadialGradient(cx, cy, sph.D * .47, cx, cy, sph.D * .6);
      glow.addColorStop(0, "rgba(150,205,255,.6)");
      glow.addColorStop(.3, "rgba(90,160,255,.25)");
      glow.addColorStop(1, "rgba(60,120,255,0)");
      pctx.fillStyle = glow;
      pctx.fillRect(0, 0, W, W);
      pctx.globalCompositeOperation = "source-over";
      ready = true;
    }

    const moonsAt = () => ["uts", "uas"].map((kind, i) => {
      const th = FRONT + (t + i) * Math.PI, depth = Math.sin(th), [x, y] = at(th);
      return { kind, x, y, depth, s: .56 + .22 * (depth + 1) };
    });
    const hidden = (m) => m.depth < 0 && Math.hypot(m.x - C.x, m.y - C.y) < R;

    function draw() {
      if (!S) return;
      const k = K, W = cv.width, ms = moonsAt().sort((a, b) => a.depth - b.depth), line = getComputedStyle(host).color;
      ctx.clearRect(0, 0, W, W);
      const orbit = (front) => {
        ctx.save();
        ctx.strokeStyle = line; ctx.globalAlpha = front ? .45 : .25; ctx.lineWidth = 1.3 * dpr;
        ctx.setLineDash(front ? [] : [4 * dpr, 8 * dpr]);
        ctx.beginPath(); ctx.ellipse(C.x * k, C.y * k, O.rx * k, O.ry * k, O.tilt, front ? 0 : Math.PI, front ? Math.PI : 2 * Math.PI); ctx.stroke();
        ctx.restore();
      };
      const moon = (m) => {
        const r = MR * k * m.s;
        ctx.drawImage(moonImage(m.kind, Math.round(2 * MR * k)), m.x * k - r, m.y * k - r, 2 * r, 2 * r);
        const tg = tags[m.kind];
        tg.style.translate = `${(m.x * S) / VB}px ${((m.y - MR * m.s) * S) / VB - 8}px`;
        tg.style.opacity = hidden(m) ? 0 : 1;
      };
      orbit(false);
      ms.filter((m) => m.depth < 0).forEach(moon);
      if (ready) { const pw = pcv.width * (2 * R * k) / sph.D; ctx.drawImage(pcv, C.x * k - pw / 2, C.y * k - pw / 2, pw, pw); }
      orbit(true);
      ms.filter((m) => m.depth >= 0).forEach(moon);
    }

    function resize() {
      const s = Math.floor(Math.min(host.clientWidth, host.clientHeight));
      if (!s || s === S) return;
      S = s; dpr = Math.min(window.devicePixelRatio || 1, 2); K = (S * dpr) / VB;
      box.style.width = box.style.height = S + "px";
      cv.width = cv.height = Math.round(S * dpr);
      const D = Math.min(460, Math.round(2 * R * K));
      if (!sph || sph.D !== D) {
        if (!sphCache.has(D)) sphCache.set(D, sphere(D));
        sph = sphCache.get(D); buf = new ImageData(D, D); pcv.width = pcv.height = Math.ceil(D * 1.26);
      }
      renderPlanet();
      draw();
      box.classList.add("on");
    }
    const settled = () => {
      const a = [];
      for (let el = host; el; el = el.parentElement) a.push(...el.getAnimations().filter((x) => x.effect?.getTiming().iterations !== Infinity));
      return Promise.allSettled(a.map((x) => x.finished));
    };
    const ro = new ResizeObserver(() => settled().then(() => requestAnimationFrame(resize)));
    ro.observe(host);
    texture(() => { renderPlanet(); draw(); });

    let last = 0;
    const tick = (now) => {
      if (!host.isConnected) return ro.disconnect();
      if (!REDUCE && TEX && sph && document.body.classList.contains("gerak") && (pos || now - last >= 33)) {
        if (!pos) { const dt = Math.min(now - last, 100); last = now; rot += dt * .005; rotC += dt * .007; }
        const end = performance.now() + 4;
        do { const to = Math.min(sph.n, pos + 2048); paint(sph, buf.data, rot, rotC, pos, to); pos = to; } while (pos < sph.n && performance.now() < end);
        if (pos === sph.n) { pos = 0; finish(); draw(); }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    function hit(clientX, clientY) {
      const r = cv.getBoundingClientRect();
      if (!r.width) return null;
      const vx = ((clientX - r.left) / r.width) * VB, vy = ((clientY - r.top) / r.height) * VB;
      const m = moonsAt().sort((a, b) => b.depth - a.depth).find((m) => !hidden(m) && Math.hypot(m.x - vx, m.y - vy) < MR * m.s + 8);
      return m ? m.kind : null;
    }
    host.addEventListener("mousemove", (e) => { host.style.cursor = hit(e.clientX, e.clientY) ? "pointer" : ""; });
    return { setT(v) { t = v; draw(); }, hit };
  }

  window.SDT = window.SDT || {};
  window.SDT.planet = { create, warm: () => texture(() => {}) };
})();
