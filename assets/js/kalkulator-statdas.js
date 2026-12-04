// kalkulator-statdas.js: Kalkulator ilmiah + Kalkulator Statistika Dasar (5 tab + grafik SVG + langkah TeX).
// Dipisahkan dari HTML agar mematuhi strict CSP (tanpa inline script) dan membangun DOM secara aman (bebas innerHTML).
window.MathJax = { tex: { inlineMath: [["\\(", "\\)"]] }, svg: { fontCache: "global" } };

(function () {
  const $ = (s) => document.querySelector(s);
  const T = String.raw;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const fmt = (v, d = 4) => (Number.isFinite(v) ? String(+v.toFixed(d)) : "—");
  const P = (v) => (v < 0 ? `(${fmt(v)})` : fmt(v));
  const toks = (t) => String(t || "").match(/-?\d+(?:\.\d+)?/g) || [];
  const parse = (t) => toks(t).map(Number);
  const decs = (t) => Math.max(0, ...toks(t).map((s) => (s.split(".")[1] || "").length));
  const sum = (a) => a.reduce((x, y) => x + y, 0);

  // Helper DOM aman (tanpa innerHTML)
  function h(tag, attrs, children) {
    const el = document.createElement(tag);
    if (attrs) {
      Object.entries(attrs).forEach(([k, v]) => {
        if (v === null || v === undefined || v === false) return;
        if (k === "class") el.className = v;
        else if (k === "text") el.textContent = String(v);
        else el.setAttribute(k, String(v));
      });
    }
    if (Array.isArray(children)) {
      children.forEach((c) => {
        if (c === null || c === undefined || c === false) return;
        el.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
      });
    }
    return el;
  }

  function sv(tag, attrs, text) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.entries(attrs).forEach(([k, v]) => {
        if (v !== null && v !== undefined) el.setAttribute(k, String(v));
      });
    }
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  const kvNode = (rows) =>
    h("dl", { class: "kv" }, rows.map(([k, v]) => h("div", null, [h("dt", { text: k }), h("dd", { text: v })])));

  const heroNode = (l, v, e = "") =>
    h("div", { class: "hero" }, [h("span", { text: l }), h("b", { text: v }), h("em", { text: e })]);

  const errNode = (msg) => h("p", { class: "err", text: msg });

  const chipsNode = (arr) =>
    h("div", { class: "chips" }, arr.map((v) => h("span", { text: fmt(v) })));

  function tableNode(headers, bodyRows, footCells) {
    const thead = h("thead", null, [h("tr", null, headers.map((c) => h("th", { text: c })))]);
    const tbody = h("tbody", null, bodyRows.map((row) => h("tr", null, row.map((c) => h("td", { text: c })))));
    const parts = [thead, tbody];
    if (footCells && footCells.length) {
      parts.push(h("tfoot", null, [h("tr", null, footCells.map((c) => h("td", { text: c })))]));
    }
    return h("table", null, parts);
  }

  function stepsNode(items) {
    return h("ol", { class: "steps" }, items.map((s) => {
      const liChildren = [h("h4", { text: s.h })];
      if (s.p) liChildren.push(h("p", { text: s.p }));
      if (Array.isArray(s.m)) {
        s.m.forEach((m) => liChildren.push(h("div", { class: "m", text: `\\[${m}\\]` })));
      }
      if (s.x) {
        if (Array.isArray(s.x)) s.x.forEach((n) => n && liChildren.push(n));
        else liChildren.push(s.x);
      }
      return h("li", null, liChildren);
    }));
  }

  function tex(el) {
    const M = window.MathJax;
    if (M && M.typesetPromise) {
      if (M.typesetClear) M.typesetClear([el]);
      M.typesetPromise([el]).catch(() => {});
    }
  }

  function put(id, nodes) {
    const el = $(id);
    if (!el) return;
    if (!nodes) {
      el.replaceChildren();
    } else if (Array.isArray(nodes)) {
      el.replaceChildren(...nodes.filter(Boolean));
    } else {
      el.replaceChildren(nodes);
    }
    tex(el);
  }

  const store = {
    get(k) { try { return localStorage.getItem("statdas:" + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem("statdas:" + k, v); } catch {} }
  };

  const ro = new ResizeObserver((es) => es.forEach((e) => e.target._draw && e.target._draw()));
  function fig(id, fn) {
    const s = $(id + " svg");
    if (!s) return;
    s._draw = () => {
      const W = s.clientWidth, H = s.clientHeight;
      if (!W) return;
      const nodes = fn(W, H);
      s.replaceChildren(...(Array.isArray(nodes) ? nodes.filter(Boolean) : []));
    };
    ro.observe(s);
    s._draw();
  }

  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const txSvg = (x, y, t, a = "middle", c = "var(--mute)", sz = 12) =>
    sv("text", { x, y, "text-anchor": a, fill: c, "font-size": sz, "font-family": "Inter,sans-serif" }, t);

  /* ---------- Data tunggal ---------- */
  function desc(xs, sample) {
    const n = xs.length, s = [...xs].sort((a, b) => a - b), S = sum(xs), mean = S / n;
    const med = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
    const cnt = new Map();
    s.forEach((v) => cnt.set(v, (cnt.get(v) || 0) + 1));
    const mx = Math.max(...cnt.values()), modes = mx > 1 ? [...cnt].filter((e) => e[1] === mx).map((e) => e[0]) : [];
    const qs = [1, 2, 3].map((i) => {
      const L = (i * (n + 1)) / 4;
      let v;
      const lo = Math.floor(L);
      if (L <= 1) v = s[0];
      else if (L >= n) v = s[n - 1];
      else v = s[lo - 1] + (L - lo) * (s[lo] - s[lo - 1]);
      return { L, lo, v };
    });
    const dev = xs.map((x) => x - mean), SS = sum(dev.map((d) => d * d)), df = sample ? n - 1 : n, vr = SS / df, sd = Math.sqrt(vr);
    return { n, s, S, mean, med, modes, mx, qs, dev, SS, df, vr, sd };
  }

  function runData() {
    const raw = $("#d-in").value, xs = parse(raw), sp = $("#d-s").value === "s";
    store.set("d-in", raw); store.set("d-s", $("#d-s").value);
    if (xs.length < 2) { put("#d-big", errNode("Masukkan minimal 2 angka.")); put("#d-steps", null); return; }
    const r = desc(xs, sp), m = sp ? T`\bar{x}` : T`\mu`, svSym = sp ? "s" : T`\sigma`, R = r.s[r.n - 1] - r.s[0];
    put("#d-big", [
      heroNode("Rata-rata", fmt(r.mean), `dari ${r.n} data`),
      kvNode([
        ["Median", fmt(r.med)],
        ["Modus", r.modes.length ? r.modes.map((v) => fmt(v)).join(", ") : "tidak ada"],
        [sp ? "Simpangan baku (s)" : "Simpangan baku (σ)", fmt(r.sd)],
        [sp ? "Varians (s²)" : "Varians (σ²)", fmt(r.vr)],
        ["Minimum", fmt(r.s[0])],
        ["Maksimum", fmt(r.s[r.n - 1])],
        ["Jangkauan", fmt(R)],
        ["Q1", fmt(r.qs[0].v)],
        ["Q3", fmt(r.qs[2].v)],
        ["Jangkauan antarkuartil", fmt(r.qs[2].v - r.qs[0].v)],
        ["Koef. variasi", fmt((r.sd / r.mean) * 100, 2) + "%"],
        ["Σx", fmt(r.S)]
      ])
    ]);
    const qStep = r.qs.map((q, i) => {
      const k = i + 1;
      const t = T`\text{Letak } Q_${k}=\frac{${k}(n+1)}{4}=\frac{${k}(${r.n}+1)}{4}=${fmt(q.L)}`;
      const v = (q.L <= 1 || q.L >= r.n || q.L === q.lo)
        ? T`Q_${k}=x_{${Math.min(r.n, Math.max(1, Math.round(q.L)))}}=${fmt(q.v)}`
        : T`Q_${k}=x_{${q.lo}}+${fmt(q.L - q.lo)}\,(x_{${q.lo + 1}}-x_{${q.lo}})=${fmt(r.s[q.lo - 1])}+${fmt(q.L - q.lo)}(${fmt(r.s[q.lo])}-${fmt(r.s[q.lo - 1])})=${fmt(q.v)}`;
      return [t, v];
    }).flat();
    const medStep = r.n % 2
      ? { p: `n = ${r.n} ganjil, jadi median adalah data ke-(n+1)/2.`, m: [T`\text{Letak}=\frac{${r.n}+1}{2}=${(r.n + 1) / 2}\;\Rightarrow\;Me=x_{${(r.n + 1) / 2}}=${fmt(r.med)}`] }
      : { p: `n = ${r.n} genap, jadi median adalah rata-rata data ke-n/2 dan ke-(n/2 + 1).`, m: [T`Me=\frac{x_{${r.n / 2}}+x_{${r.n / 2 + 1}}}{2}=\frac{${fmt(r.s[r.n / 2 - 1])}+${fmt(r.s[r.n / 2])}}{2}=${fmt(r.med)}`] };
    const tbl = r.n <= 30
      ? h("div", { class: "scroll" }, [
          tableNode(
            ["i", "xᵢ", "xᵢ − x̄", "(xᵢ − x̄)²"],
            xs.map((x, i) => [i + 1, fmt(x), fmt(r.dev[i]), fmt(r.dev[i] ** 2)]),
            ["Σ", fmt(r.S), fmt(sum(r.dev)), fmt(r.SS)]
          )
        ])
      : null;
    put("#d-steps", stepsNode([
      { h: "Urutkan data", p: `Data diurutkan dari kecil ke besar (n = ${r.n}). Urutan ini dipakai untuk median dan kuartil.`, x: chipsNode(r.s) },
      { h: "Rata-rata", p: "Jumlahkan semua data, lalu bagi dengan banyak data.", m: [T`${m}=\frac{\sum x_i}{n}=\frac{${fmt(r.S)}}{${r.n}}=${fmt(r.mean)}`] },
      { h: "Median", ...medStep },
      { h: "Modus", p: r.modes.length ? `Nilai yang paling sering muncul: ${r.modes.map((v) => fmt(v)).join(", ")} (muncul ${r.mx} kali).` : "Semua nilai muncul sekali, jadi data ini tidak punya modus." },
      { h: "Kuartil", p: "Letak kuartil dicari dengan i(n+1)/4. Kalau letaknya pecahan, nilainya diinterpolasi di antara dua data yang mengapitnya.", m: qStep },
      { h: "Jangkauan dan jangkauan antarkuartil", m: [T`R=x_{maks}-x_{min}=${fmt(r.s[r.n - 1])}-${P(r.s[0])}=${fmt(R)}`, T`IQR=Q_3-Q_1=${fmt(r.qs[2].v)}-${P(r.qs[0].v)}=${fmt(r.qs[2].v - r.qs[0].v)}`] },
      { h: "Varians", p: `Hitung selisih tiap data dengan rata-rata, kuadratkan, lalu jumlahkan. ${sp ? "Karena sampel, pembaginya n − 1." : "Karena populasi, pembaginya n."}`, x: tbl, m: [T`${svSym}^2=\frac{\sum (x_i-${m})^2}{${sp ? "n-1" : "n"}}=\frac{${fmt(r.SS)}}{${r.df}}=${fmt(r.vr)}`] },
      { h: "Simpangan baku", p: "Simpangan baku adalah akar dari varians.", m: [T`${svSym}=\sqrt{${fmt(r.vr)}}=${fmt(r.sd)}`] },
      { h: "Koefisien variasi", p: "Menunjukkan seberapa besar sebaran data dibanding rata-ratanya.", m: [T`KV=\frac{${svSym}}{${m}}\times100\%=\frac{${fmt(r.sd)}}{${fmt(r.mean)}}\times100\%=${fmt((r.sd / r.mean) * 100, 2)}\%`] }
    ]));
    fig("#d-fig", (W, H) => {
      const s = r.s, lo = s[0], hi = s[r.n - 1], pad = 28, sp2 = hi - lo || 1, X = (v) => pad + ((v - lo) / sp2) * (W - 2 * pad);
      const by = H * 0.62, cnt = {}, out = [];
      s.forEach((v) => {
        const k = fmt(v);
        cnt[k] = (cnt[k] || 0) + 1;
        out.push(sv("circle", { class: "an", cx: X(v), cy: by - 60 - (cnt[k] - 1) * 11, r: 4.5, fill: "var(--acc)", opacity: ".85" }));
      });
      const [q1, q2, q3] = r.qs.map((q) => X(q.v));
      out.push(
        sv("line", { x1: X(lo), x2: X(hi), y1: by, y2: by, stroke: "var(--mute)" }),
        sv("rect", { x: q1, y: by - 16, width: Math.max(1, q3 - q1), height: 32, fill: "var(--lime)", stroke: css("--g"), "stroke-width": 1.5, rx: 4 }),
        sv("line", { x1: q2, x2: q2, y1: by - 16, y2: by + 16, stroke: css("--g"), "stroke-width": 3 }),
        sv("path", { d: `M${X(r.mean)} ${by + 22} l-6 10 h12z`, fill: "var(--co)" }),
        txSvg(X(r.mean), by + 46, "rata-rata " + fmt(r.mean, 2), "middle", "var(--co)"),
        txSvg(X(lo), H - 10, fmt(lo), "start"),
        txSvg(X(hi), H - 10, fmt(hi), "end"),
        W > 420 ? txSvg(q2, by - 24, "median", "middle", "var(--ink)") : null,
        txSvg(12, 18, "Sebaran data dan diagram kotak", "start", "var(--mute)", 13)
      );
      return out;
    });
  }

  /* ---------- Data berkelompok ---------- */
  function grouped(rows, unit, sp, pre) {
    const c = +(rows[0].hi - rows[0].lo + unit).toFixed(6), d = Math.max(0, -Math.log10(unit));
    let cum = 0;
    rows.forEach((r) => { r.x = (r.lo + r.hi) / 2; r.Tb = +(r.lo - unit / 2).toFixed(d + 1); r.Ta = +(r.hi + unit / 2).toFixed(d + 1); r.F = cum; cum += r.f; r.cum = cum; r.fx = r.f * r.x; });
    const n = cum, mean = sum(rows.map((r) => r.fx)) / n;
    rows.forEach((r) => (r.fd = r.f * (r.x - mean) ** 2));
    const SS = sum(rows.map((r) => r.fd)), df = sp ? n - 1 : n, vr = SS / df, sd = Math.sqrt(vr);
    const loc = (p) => rows.find((r) => r.cum >= p - 1e-9) || rows[rows.length - 1];
    const pos = (p, lab, nm) => {
      const r = loc(p), v = r.Tb + ((p - r.F) / r.f) * c;
      return {
        v,
        s: {
          h: nm,
          p: `Letak ${lab} = ${fmt(p)}, berada di kelas ${fmt(r.lo)}–${fmt(r.hi)} (frekuensi kumulatif pertama yang ≥ ${fmt(p)}). Tb = ${fmt(r.Tb)}, F (kumulatif sebelum kelas) = ${r.F}, f = ${r.f}, c = ${fmt(c)}.`,
          m: [T`${nm === "Median" ? "Me" : nm.replace("Kuartil ", "Q_")}=Tb+\left(\frac{${lab.replace("n", T`n`)}-F}{f}\right)c=${fmt(r.Tb)}+\left(\frac{${fmt(p)}-${r.F}}{${r.f}}\right)${fmt(c)}=${fmt(v)}`]
        }
      };
    };
    const me = pos(n / 2, "n/2", "Median"), q1 = pos(n / 4, "n/4", "Kuartil 1"), q3 = pos((3 * n) / 4, "3n/4", "Kuartil 3");
    const mi = rows.reduce((b, r, i) => (r.f > rows[b].f ? i : b), 0), mr = rows[mi];
    const d1 = mr.f - (rows[mi - 1]?.f || 0), d2 = mr.f - (rows[mi + 1]?.f || 0);
    const mo = d1 + d2 ? mr.Tb + (d1 / (d1 + d2)) * c : mr.Tb + c / 2;
    const m = sp ? T`\bar{x}` : T`\mu`, svSym = sp ? "s" : T`\sigma`;
    const big = [
      heroNode("Rata-rata", fmt(mean), `dari ${n} data`),
      kvNode([
        ["Median", fmt(me.v)],
        ["Modus", fmt(mo)],
        [sp ? "Simpangan baku (s)" : "Simpangan baku (σ)", fmt(sd)],
        [sp ? "Varians (s²)" : "Varians (σ²)", fmt(vr)],
        ["Q1", fmt(q1.v)],
        ["Q3", fmt(q3.v)],
        ["Banyak kelas", rows.length],
        ["Panjang kelas", fmt(c)]
      ])
    ];
    const tab = tableNode(
      ["Kelas", "Tepi kelas", "xᵢ", "fᵢ", "F kum.", "fᵢxᵢ", "fᵢ(xᵢ − x̄)²"],
      rows.map((r) => [`${fmt(r.lo)} – ${fmt(r.hi)}`, `${fmt(r.Tb)} – ${fmt(r.Ta)}`, fmt(r.x), r.f, r.cum, fmt(r.fx), fmt(r.fd)]),
      ["Jumlah", "", "", n, "", fmt(sum(rows.map((r) => r.fx))), fmt(SS)]
    );
    const st = [
      ...pre,
      { h: "Titik tengah kelas", p: "Setiap kelas diwakili titik tengahnya: (batas bawah + batas atas) / 2. Contoh kelas pertama:", m: [T`x_1=\frac{${fmt(rows[0].lo)}+${fmt(rows[0].hi)}}{2}=${fmt(rows[0].x)}`] },
      { h: "Rata-rata", p: "Kalikan tiap titik tengah dengan frekuensinya (kolom fᵢxᵢ), jumlahkan, lalu bagi dengan n.", m: [T`${m}=\frac{\sum f_i x_i}{\sum f_i}=\frac{${fmt(sum(rows.map((r) => r.fx)))}}{${n}}=${fmt(mean)}`] },
      me.s,
      { h: "Modus", p: `Kelas modus adalah kelas dengan frekuensi terbesar: ${fmt(mr.lo)}–${fmt(mr.hi)} (f = ${mr.f}). d₁ = selisih dengan kelas sebelumnya, d₂ = selisih dengan kelas sesudahnya.`, m: [T`d_1=${mr.f}-${rows[mi - 1]?.f || 0}=${d1},\quad d_2=${mr.f}-${rows[mi + 1]?.f || 0}=${d2}`, T`Mo=Tb+\left(\frac{d_1}{d_1+d_2}\right)c=${fmt(mr.Tb)}+\left(\frac{${d1}}{${d1}+${d2}}\right)${fmt(c)}=${fmt(mo)}`] },
      q1.s, q3.s,
      { h: "Varians dan simpangan baku", p: `Pakai kolom fᵢ(xᵢ − x̄)² di tabel. ${sp ? "Sampel: pembagi n − 1." : "Populasi: pembagi n."}`, m: [T`${svSym}^2=\frac{\sum f_i(x_i-${m})^2}{${sp ? "n-1" : "n"}}=\frac{${fmt(SS)}}{${df}}=${fmt(vr)}`, T`${svSym}=\sqrt{${fmt(vr)}}=${fmt(sd)}`] }
    ];
    return { big, tab, st, rows, mean, me: me.v };
  }

  function histo(id, g) {
    fig(id, (W, H) => {
      const rs = g.rows, mx = Math.max(...rs.map((r) => r.f)), L = 28, B = H - 30, top = 34, bw = (W - L - 12) / rs.length;
      const out = [];
      rs.forEach((r, i) => {
        const hh = ((B - top) * r.f) / mx, x = L + i * bw;
        out.push(
          sv("rect", { class: "an", x: x + 1, y: B - hh, width: Math.max(1, bw - 2), height: hh, fill: i % 2 ? "var(--acc)" : css("--g"), opacity: i % 2 ? 0.8 : 1, rx: 3 }),
          txSvg(x + bw / 2, B - hh - 6, r.f, "middle", "var(--ink)")
        );
        if (bw > 38) out.push(txSvg(x + bw / 2, B + 16, fmt(r.x), "middle"));
      });
      out.push(
        sv("line", { x1: L, x2: W - 12, y1: B, y2: B, stroke: "var(--mute)" }),
        txSvg(12, 18, "Histogram (label bawah: titik tengah kelas)", "start", "var(--mute)", 13)
      );
      return out;
    });
  }

  function runFreq() {
    const raw = $("#f-in").value, xs = parse(raw), sp = $("#f-s").value === "s";
    store.set("f-in", raw); store.set("f-s", $("#f-s").value);
    if (xs.length < 5) { put("#f-big", errNode("Masukkan minimal 5 angka.")); put("#f-tab", null); put("#f-steps", null); return; }
    const d = decs(raw), u = 10 ** -d, n = xs.length, mn = Math.min(...xs), mxv = Math.max(...xs), R = +(mxv - mn).toFixed(d);
    const kr = 1 + 3.322 * Math.log10(n), k = Math.ceil(kr), cr = R / k, c = +(Math.ceil(cr / u - 1e-9) * u).toFixed(d) || u;
    const rows = [];
    for (let i = 0; i < 200; i++) {
      const lo = +(mn + i * c).toFixed(d);
      if (lo > mxv + 1e-9) break;
      const hi = +(lo + c - u).toFixed(d);
      rows.push({ lo, hi, f: xs.filter((x) => x >= lo - 1e-9 && x <= hi + 1e-9).length });
    }
    const pre = [
      { h: "Banyak kelas (aturan Sturges)", p: `n = ${n}. Hasilnya dibulatkan ke atas.`, m: [T`k=1+3{,}322\log n=1+3{,}322\log ${n}=${fmt(kr)}\approx${k}`] },
      { h: "Jangkauan dan panjang kelas", p: `Panjang kelas dibulatkan ke atas sesuai ketelitian data (${d ? d + " desimal" : "bilangan bulat"}). Kelas pertama dimulai dari data terkecil.${rows.length !== k ? ` Karena ${k} kelas belum mencakup data terbesar, ditambah 1 kelas sehingga jadi ${rows.length}.` : ""}`, m: [T`R=${fmt(mxv)}-${P(mn)}=${fmt(R)}`, T`c=\frac{R}{k}=\frac{${fmt(R)}}{${k}}=${fmt(cr)}\approx${fmt(c)}`] }
    ];
    const g = grouped(rows, u, sp, pre);
    put("#f-big", g.big); put("#f-tab", g.tab); put("#f-steps", stepsNode(g.st)); histo("#f-fig", g);
  }

  function runGroup() {
    const raw = $("#g-in").value, sp = $("#g-s").value === "s";
    store.set("g-in", raw); store.set("g-s", $("#g-s").value);
    const rows = raw.split("\n").map((l) => parse(l.replace(/(\d)\s*[-–]\s*(?=\d)/g, "$1 "))).filter((a) => a.length >= 3).map((a) => ({ lo: a[0], hi: a[1], f: a[2] }));
    const bad = rows.length < 2 || rows.some((r) => r.hi < r.lo || r.f < 0) || sum(rows.map((r) => r.f)) < 1;
    if (bad) { put("#g-big", errNode('Isi minimal 2 kelas dengan format "41-50 5", batas atas ≥ batas bawah.')); put("#g-tab", null); put("#g-steps", null); return; }
    const d = Math.max(0, ...rows.map((r) => decs(r.lo + " " + r.hi))), g = grouped(rows, 10 ** -d, sp, []);
    put("#g-big", g.big); put("#g-tab", g.tab); put("#g-steps", stepsNode(g.st)); histo("#g-fig", g);
  }

  /* ---------- Korelasi & regresi ---------- */
  function runReg() {
    const rx = $("#r-x").value, ry = $("#r-y").value, x = parse(rx), y = parse(ry), x0 = parseFloat($("#r-p").value);
    store.set("r-x", rx); store.set("r-y", ry); store.set("r-p", $("#r-p").value);
    if (x.length < 3 || x.length !== y.length) {
      put("#r-big", errNode(x.length !== y.length ? `Jumlah X (${x.length}) dan Y (${y.length}) belum sama.` : "Masukkan minimal 3 pasang data."));
      put("#r-tab", null); put("#r-steps", null); return;
    }
    const n = x.length, Sx = sum(x), Sy = sum(y), Sxy = sum(x.map((v, i) => v * y[i])), Sx2 = sum(x.map((v) => v * v)), Sy2 = sum(y.map((v) => v * v));
    const Dx = n * Sx2 - Sx * Sx, Dy = n * Sy2 - Sy * Sy, Nm = n * Sxy - Sx * Sy;
    if (!Dx || !Dy) { put("#r-big", errNode("Semua nilai X (atau Y) sama, jadi korelasi tidak bisa dihitung.")); return; }
    const b = Nm / Dx, a = Sy / n - (b * Sx) / n, r = Nm / Math.sqrt(Dx * Dy), ar = Math.abs(r);
    const lv = ar < 0.2 ? "sangat lemah" : ar < 0.4 ? "lemah" : ar < 0.6 ? "sedang" : ar < 0.8 ? "kuat" : "sangat kuat";
    const arah = r > 0 ? "positif (X naik, Y ikut naik)" : r < 0 ? "negatif (X naik, Y turun)" : "tidak ada";
    const eq = `ŷ = ${fmt(a)} ${b < 0 ? "−" : "+"} ${fmt(Math.abs(b))}x`;
    put("#r-big", [
      heroNode("Koefisien korelasi r", fmt(r), `hubungan ${lv}`),
      kvNode([
        ["Persamaan regresi", eq],
        ["Determinasi r²", fmt(r * r * 100, 2) + "%"],
        ["Konstanta a", fmt(a)],
        ["Kemiringan b", fmt(b)],
        ...(Number.isFinite(x0) ? [[`ŷ saat x = ${fmt(x0)}`, fmt(a + b * x0)]] : [])
      ])
    ]);
    put("#r-tab", tableNode(
      ["i", "x", "y", "xy", "x²", "y²"],
      n <= 40 ? x.map((v, i) => [i + 1, fmt(v), fmt(y[i]), fmt(v * y[i]), fmt(v * v), fmt(y[i] ** 2)]) : [],
      ["Σ", fmt(Sx), fmt(Sy), fmt(Sxy), fmt(Sx2), fmt(Sy2)]
    ));
    put("#r-steps", stepsNode([
      { h: "Lengkapi tabel kerja", p: `Hitung kolom xy, x², dan y² untuk setiap pasangan, lalu jumlahkan (lihat tabel di atas). n = ${n}.` },
      { h: "Koefisien regresi b (kemiringan)", p: "b menunjukkan perubahan Y setiap X naik 1 satuan.", m: [T`b=\frac{n\sum xy-\sum x\sum y}{n\sum x^2-(\sum x)^2}=\frac{${n}(${fmt(Sxy)})-(${fmt(Sx)})(${fmt(Sy)})}{${n}(${fmt(Sx2)})-(${fmt(Sx)})^2}=\frac{${fmt(Nm)}}{${fmt(Dx)}}=${fmt(b)}`] },
      { h: "Konstanta a", p: "a adalah nilai Y saat X = 0.", m: [T`a=\bar{y}-b\bar{x}=${fmt(Sy / n)}-${P(b)}(${fmt(Sx / n)})=${fmt(a)}`] },
      {
        h: "Persamaan regresi",
        m: [T`\hat{y}=${fmt(a)}${b < 0 ? "-" : "+"}${fmt(Math.abs(b))}x`],
        x: Number.isFinite(x0) ? [h("p", { text: `Untuk x = ${fmt(x0)}:` }), h("div", { class: "m", text: `\\[\\hat{y}=${fmt(a)}${b < 0 ? "-" : "+"}${fmt(Math.abs(b))}(${fmt(x0)})=${fmt(a + b * x0)}\\]` })] : null
      },
      { h: "Koefisien korelasi Pearson", p: `r bernilai −1 sampai 1. Hasilnya ${fmt(r)}: arah ${arah}, kekuatan ${lv}.`, m: [T`r=\frac{n\sum xy-\sum x\sum y}{\sqrt{[n\sum x^2-(\sum x)^2][n\sum y^2-(\sum y)^2]}}=\frac{${fmt(Nm)}}{\sqrt{(${fmt(Dx)})(${fmt(Dy)})}}=${fmt(r)}`] },
      { h: "Koefisien determinasi", p: `Sekitar ${fmt(r * r * 100, 2)}% variasi Y dapat dijelaskan oleh X lewat persamaan regresi ini.`, m: [T`r^2=(${fmt(r)})^2=${fmt(r * r)}`] },
      { h: "Cara membaca kekuatan r", p: "Pedoman yang umum dipakai di buku statistika Indonesia (Sugiyono): 0,00–0,199 sangat lemah; 0,20–0,399 lemah; 0,40–0,599 sedang; 0,60–0,799 kuat; 0,80–1,000 sangat kuat. Ingat: korelasi kuat belum tentu berarti X menyebabkan Y." }
    ]));
    fig("#r-fig", (W, H) => {
      const p = 34, x1 = Math.min(...x), x2 = Math.max(...x), y1 = Math.min(...y), y2 = Math.max(...y);
      const X = (v) => p + ((v - x1) / (x2 - x1 || 1)) * (W - 2 * p), Y = (v) => H - p - ((v - y1) / (y2 - y1 || 1)) * (H - 2 * p - 10);
      return [
        sv("line", { x1: X(x1), y1: Y(a + b * x1), x2: X(x2), y2: Y(a + b * x2), stroke: "var(--co)", "stroke-width": 2.5 }),
        ...x.map((v, i) => sv("circle", { class: "an", cx: X(v), cy: Y(y[i]), r: 5.5, fill: "var(--acc)" })),
        txSvg(12, 18, "Diagram pencar dan garis regresi", "start", "var(--mute)", 13),
        txSvg(W - 12, 18, eq, "end", "var(--co)", 13),
        txSvg(X(x1), H - 10, "x = " + fmt(x1), "start"),
        txSvg(X(x2), H - 10, fmt(x2), "end")
      ];
    });
  }

  /* ---------- Distribusi normal ---------- */
  function erf(z) {
    const s = Math.sign(z), t = 1 / (1 + 0.3275911 * Math.abs(z));
    return s * (1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z));
  }
  const Phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2));

  function runNorm() {
    const g = (id) => parseFloat($(id).value), mu = g("#n-mu"), sd = g("#n-sd"), a = g("#n-a"), b = g("#n-b"), md = $("#n-mode").value;
    ["n-mu", "n-sd", "n-a", "n-b", "n-mode"].forEach((k) => store.set(k, $("#" + k).value));
    $("#n-b").disabled = md !== "bt";
    if (![mu, sd, a].every(Number.isFinite) || sd <= 0 || (md === "bt" && !(b > a))) {
      put("#n-big", errNode("Isi μ, σ (> 0), dan a. Untuk P(a < X < b), b harus lebih besar dari a."));
      put("#n-steps", null); return;
    }
    const za = (a - mu) / sd, zb = (b - mu) / sd, pa = Phi(za), pb = Phi(zb), p = md === "lt" ? pa : md === "gt" ? 1 - pa : pb - pa;
    const lab = md === "lt" ? `P(X < ${fmt(a)})` : md === "gt" ? `P(X > ${fmt(a)})` : `P(${fmt(a)} < X < ${fmt(b)})`;
    put("#n-big", [
      heroNode(lab, fmt(p), `= ${fmt(p * 100, 2)}%`),
      kvNode([["z untuk a", fmt(za)], ["Φ(z a)", fmt(pa)], ...(md === "bt" ? [["z untuk b", fmt(zb)], ["Φ(z b)", fmt(pb)]] : [])])
    ]);
    put("#n-steps", stepsNode([
      { h: "Ubah ke nilai z (standarisasi)", p: "Nilai z menunjukkan berapa simpangan baku jarak x dari rata-rata.", m: [T`z_a=\frac{${fmt(a)}-${P(mu)}}{${fmt(sd)}}=${fmt(za)}`, ...(md === "bt" ? [T`z_b=\frac{${fmt(b)}-${P(mu)}}{${fmt(sd)}}=${fmt(zb)}`] : [])] },
      { h: "Cari luas di kiri z", p: "Φ(z) adalah luas daerah di bawah kurva normal baku di sebelah kiri z (nilai yang ada di tabel Z).", m: [T`\Phi(${fmt(za, 2)})=${fmt(pa)}`, ...(md === "bt" ? [T`\Phi(${fmt(zb, 2)})=${fmt(pb)}`] : [])] },
      {
        h: "Hitung peluangnya",
        p: md === "lt" ? "Luas di kiri langsung menjadi jawabannya." : md === "gt" ? "Luas total kurva = 1, jadi luas di kanan = 1 − luas di kiri." : "Luas di antara dua titik = luas kiri b dikurangi luas kiri a.",
        m: [md === "lt" ? T`P(X<${fmt(a)})=P(Z<${fmt(za)})=${fmt(p)}` : md === "gt" ? T`P(X>${fmt(a)})=1-\Phi(${fmt(za)})=1-${fmt(pa)}=${fmt(p)}` : T`P(${fmt(a)}<X<${fmt(b)})=\Phi(${fmt(zb)})-\Phi(${fmt(za)})=${fmt(pb)}-${fmt(pa)}=${fmt(p)}`]
      }
    ]));
    fig("#n-fig", (W, H) => {
      const p0 = 20, B = H - 30, lo = mu - 4 * sd, hi = mu + 4 * sd;
      const X = (v) => p0 + ((v - lo) / (hi - lo)) * (W - 2 * p0), f = (v) => Math.exp(-(((v - mu) / sd) ** 2) / 2), Y = (v) => B - f(v) * (B - 40);
      const L = md === "gt" ? a : md === "bt" ? a : lo, R = md === "lt" ? a : md === "bt" ? b : hi, N = 120;
      let curve = "", area = `M${X(Math.max(lo, L))} ${B}`;
      for (let i = 0; i <= N; i++) { const v = lo + ((hi - lo) * i) / N; curve += (i ? "L" : "M") + X(v) + " " + Y(v); }
      for (let i = 0; i <= N; i++) { const v = Math.max(lo, L) + ((Math.min(hi, R) - Math.max(lo, L)) * i) / N; area += `L${X(v)} ${Y(v)}`; }
      area += `L${X(Math.min(hi, R))} ${B}Z`;
      const mk = (v, t) => v >= lo && v <= hi ? [sv("line", { x1: X(v), x2: X(v), y1: B, y2: Y(v) - 6, stroke: "var(--co)", "stroke-dasharray": "4 3" }), txSvg(X(v), B + 16, t, "middle", "var(--co)")] : [];
      return [
        sv("path", { d: area, fill: "var(--co)", opacity: ".35" }),
        sv("path", { d: curve, fill: "none", stroke: "var(--acc)", "stroke-width": 2.5 }),
        sv("line", { x1: p0, x2: W - p0, y1: B, y2: B, stroke: "var(--mute)" }),
        txSvg(X(mu), B + 16, "μ = " + fmt(mu)),
        ...mk(a, "a"),
        ...(md === "bt" ? mk(b, "b") : []),
        txSvg(12, 18, "Daerah arsir = peluang yang dicari", "start", "var(--mute)", 13)
      ];
    });
  }

  /* ---------- Wiring ---------- */
  const run = { data: runData, frekuensi: runFreq, berkelompok: runGroup, regresi: runReg, normal: runNorm };
  ["d-in", "d-s", "f-in", "f-s", "g-in", "g-s", "r-x", "r-y", "r-p", "n-mu", "n-sd", "n-a", "n-b", "n-mode"].forEach((k) => {
    const v = store.get(k);
    if (v !== null) $("#" + k).value = v;
  });
  let tm;
  document.querySelectorAll("textarea,input,select").forEach((el) => el.addEventListener("input", () => {
    clearTimeout(tm);
    const sec = el.closest("section").id;
    tm = setTimeout(() => run[sec](), 250);
  }));
  $("#f-copy").addEventListener("click", () => { $("#f-in").value = $("#d-in").value; runFreq(); });

  /* ---------- Kalkulator ilmiah & penyamar ---------- */
  const KODE = "016";   // ketik 016 lalu tekan "=" untuk membuka Statdas
  const TAHAN = 800;    // atau tahan tombol "=" selama 0,8 detik
  const FN = ["sin⁻¹(", "cos⁻¹(", "tan⁻¹(", "sin(", "cos(", "tan(", "lg(", "ln(", "√("];
  function tokenize(s) {
    const t = []; let i = 0;
    while (i < s.length) {
      const r = s.slice(i); let m;
      if ((m = r.match(/^(\d+(,\d*)?|,\d+)/))) { t.push({ k: "n", v: parseFloat(m[0].replace(",", ".")) }); i += m[0].length; continue; }
      const f = FN.find((fn) => r.startsWith(fn));
      if (f) { t.push({ k: "f", v: f.slice(0, -1) }); i += f.length; continue; }
      if (r.startsWith("⁻¹")) { t.push({ k: "p", v: "⁻¹" }); i += 2; continue; }
      const c = s[i];
      if ("+−×÷^".includes(c)) t.push({ k: "o", v: c });
      else if ("!%²".includes(c)) t.push({ k: "p", v: c });
      else if (c === "π") t.push({ k: "n", v: Math.PI });
      else if (c === "e") t.push({ k: "n", v: Math.E });
      else if (c === "(" || c === ")") t.push({ k: c });
      else throw 0;
      i++;
    }
    return t;
  }
  const fact = (n) => { if (n < 0 || n % 1 || n > 170) return NaN; let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
  function calc(s, deg) {
    const t = tokenize(s), R = deg ? Math.PI / 180 : 1; let p = 0;
    const pk = () => t[p], nx = () => t[p++], isO = (x, o) => x && x.k === "o" && o.includes(x.v);
    const expr = () => { let v = term(); while (isO(pk(), "+−")) { const o = nx().v, w = term(); v = o === "+" ? v + w : v - w; } return v; };
    const term = () => { let v = unary(); for (;;) { const x = pk(); if (isO(x, "×÷")) { nx(); const w = unary(); v = x.v === "×" ? v * w : v / w; } else if (x && (x.k === "n" || x.k === "f" || x.k === "(")) v *= unary(); else return v; } };
    const unary = () => { if (isO(pk(), "−")) { nx(); return -unary(); } if (isO(pk(), "+")) { nx(); return unary(); } return power(); };
    const power = () => { const b = post(); if (isO(pk(), "^")) { nx(); return Math.pow(b, unary()); } return b; };
    const post = () => { let v = prim(); while (pk() && pk().k === "p") { const o = nx().v; v = o === "!" ? fact(v) : o === "%" ? v / 100 : o === "²" ? v * v : 1 / v; } return v; };
    const fn = (f, v) => ({ sin: Math.sin(v * R), cos: Math.cos(v * R), tan: Math.tan(v * R), "sin⁻¹": Math.asin(v) / R, "cos⁻¹": Math.acos(v) / R, "tan⁻¹": Math.atan(v) / R, lg: Math.log10(v), ln: Math.log(v), "√": Math.sqrt(v) })[f];
    const prim = () => { const x = nx(); if (!x) throw 0; if (x.k === "n") return x.v; if (x.k === "(" || x.k === "f") { const v = expr(); if (pk() && pk().k === ")") nx(); return x.k === "(" ? v : fn(x.v, v); } throw 0; };
    const v = expr(); if (p < t.length) throw 0; return v;
  }
  function fmtC(v) {
    if (!Number.isFinite(v)) return "Error";
    if (Math.abs(v) < 1e-12) return "0";
    v = +v.toPrecision(12);
    const a = Math.abs(v);
    if (a >= 1e15 || a < 1e-9) { const [m, e] = v.toExponential(8).split("e"); return String(+m).replace(".", ",") + "×10^(" + (+e) + ")"; }
    return String(v).replace(".", ",");
  }

  let ex = "", done = false, deg = true, second = false, sci = true, hist = [];
  const KEYS = [
    ["2nd", "2nd", "s", 1], ["deg", "deg", "s", 1], ["sin", "f:sin", "s", 1], ["cos", "f:cos", "s", 1], ["tan", "f:tan", "s", 1],
    ["xʸ", "^", "s", 1], ["lg", "f:lg", "s", 1], ["ln", "f:ln", "s", 1], ["(", "(", "s", 1], [")", ")", "s", 1],
    ["√x", "f:√", "s", 1], ["AC", "ac", "o"], ["⌫", "bs", "o"], ["%", "%", "o"], ["÷", "÷", "o"],
    ["x!", "!", "s", 1], ["7", "7"], ["8", "8"], ["9", "9"], ["×", "×", "o"],
    ["¹/x", "⁻¹", "s", 1], ["4", "4"], ["5", "5"], ["6", "6"], ["−", "−", "o"],
    ["π", "π", "s", 1], ["1", "1"], ["2", "2"], ["3", "3"], ["+", "+", "o"],
    ["⇄", "mode", "o"], ["e", "e", "", 1], ["0", "0"], [",", ","], ["=", "=", "eq"]
  ];
  const ALT = { "f:sin": "sin⁻¹", "f:cos": "cos⁻¹", "f:tan": "tan⁻¹", "f:lg": "10ˣ", "f:ln": "eˣ", "f:√": "x²" };
  const kb = $("#keys");

  function drawKeys() {
    kb.className = sci ? "" : "basic";
    const btns = KEYS.map(([l, a, c, s]) => {
      const cls = [c || "", a === "2nd" && second ? "on" : ""].filter(Boolean).join(" ");
      const txt = second && ALT[a] ? ALT[a] : a === "deg" ? (deg ? "deg" : "rad") : l;
      const attrs = { type: "button", "data-a": a, "aria-label": l, text: txt };
      if (cls) attrs.class = cls;
      if (s) attrs["data-sci"] = "";
      return h("button", attrs);
    });
    kb.replaceChildren(...btns);
  }

  function paint() {
    $("#expr").textContent = ex || "0";
    $("#cdeg").textContent = deg ? "DEG" : "RAD";
    $("#hist").replaceChildren(...hist.map((item) => h("div", { text: item })));
    let pv = "";
    if (!done && /[+−×÷^!%²⁻¹(]/.test(ex)) {
      try { const v = calc(ex, deg); if (Number.isFinite(v)) pv = "= " + fmtC(v); } catch {}
    }
    $("#prev").textContent = pv;
  }

  const lastNum = () => (ex.match(/[\d,]*$/) || [""])[0];
  function press(a) {
    if (/^\d$/.test(a) || a === ",") {
      if (done) { ex = ""; done = false; }
      if (a === ",") { if (lastNum().includes(",")) return; if (!/\d$/.test(ex)) ex += "0"; }
      ex += a;
    } else if ("+−×÷^".includes(a)) {
      done = false;
      if (ex === "" && a !== "−") ex = "0";
      if (/[+−×÷^]$/.test(ex)) ex = ex.slice(0, -1);
      ex += a;
    } else if (a.startsWith("f:")) {
      const f = a.slice(2), map = { sin: "sin⁻¹(", cos: "cos⁻¹(", tan: "tan⁻¹(", lg: "10^(", ln: "e^(" };
      if (second && f === "√") { done = false; ex += "²"; }
      else { const ins = second ? map[f] : f + "("; if (done) { ex = ins + ex; done = false; } else ex += ins; }
    } else if ("!%⁻¹".includes(a)) { done = false; ex += a; }
    else if (a === "π" || a === "e" || a === "(") { if (done) { ex = ""; done = false; } ex += a; }
    else if (a === ")") { done = false; ex += a; }
    else if (a === "ac") { ex = ""; done = false; }
    else if (a === "bs") { done = false; const m = [...FN, "⁻¹"].find((f) => ex.endsWith(f)); ex = ex.slice(0, m ? -m.length : -1); }
    else if (a === "deg") { deg = !deg; drawKeys(); }
    else if (a === "2nd") { second = !second; drawKeys(); }
    else if (a === "mode") { sci = !sci; drawKeys(); }
    else if (a === "=") {
      if (ex.trim() === KODE) { unlock(); return; }
      if (!ex) return;
      let r;
      try { r = fmtC(calc(ex, deg)); } catch { r = "Error"; }
      hist = [...hist, `${ex}= ${r}`].slice(-3);
      ex = r === "Error" ? "" : r;
      done = true;
      if (r === "Error") $("#prev").textContent = "Error";
    }
    paint();
  }

  let hold, held = false;
  kb.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; if (held) { held = false; return; } press(b.dataset.a); });
  kb.addEventListener("pointerdown", (e) => { const b = e.target.closest("button"); if (b && b.dataset.a === "=") hold = setTimeout(() => { held = true; unlock(); }, TAHAN); });
  ["pointerup", "pointerleave", "pointercancel"].forEach((v) => kb.addEventListener(v, () => clearTimeout(hold)));
  kb.addEventListener("contextmenu", (e) => e.preventDefault());
  addEventListener("keydown", (e) => {
    if ($("#calc").hidden || e.ctrlKey || e.metaKey) return;
    const m = { ".": ",", ",": ",", "-": "−", "*": "×", "/": "÷", Enter: "=", "=": "=", Backspace: "bs", Escape: "ac", "^": "^", "(": "(", ")": ")", "%": "%", "!": "!", "+": "+" };
    const a = /^\d$/.test(e.key) ? e.key : m[e.key];
    if (a) { e.preventDefault(); press(a); }
  });

  function unlock() {
    ex = ""; done = false; paint();
    $("#calc").hidden = true; $("#stat").hidden = false;
    scrollTo(0, 0);
    show(location.hash.slice(1));
  }
  $("#lock").addEventListener("click", () => { held = false; $("#stat").hidden = true; $("#calc").hidden = false; });

  drawKeys();
  paint();

  function show(t) {
    if (!run[t]) t = "data";
    document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", b.dataset.t === t));
    document.querySelectorAll("main section").forEach((s) => (s.hidden = s.id !== t));
    run[t]();
  }
  document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => { location.hash = b.dataset.t; }));
  addEventListener("hashchange", () => { if (!$("#stat").hidden) show(location.hash.slice(1)); });
})();
