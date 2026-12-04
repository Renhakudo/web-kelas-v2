(function () {
// app.js (skrip biasa; dijalankan terakhir)
// Titik masuk situs: memuat data, membangun menu, membuka/menutup panel,
// kendali keyboard, dan tautan langsung ke panel (mis. index.html#jadwal).


const MENU = [
  { key: "jadwal", label: "Jadwal", desc: "Jadwal kuliah, tenggat, dan ujian", r: -15, x: 2 },
  { key: "anggota", label: "Anggota", desc: "Daftar mahasiswa", r: -11, x: 0 },
  { key: "pengurus", label: "Pengurus", desc: "Struktur organisasi", r: -7, x: 3.2 },
  { key: "tugas", label: "Tugas", desc: "Tugas dan tenggat", r: -2, x: 3.8 },
  { key: "rangkuman", label: "Rangkuman", desc: "Rangkuman UTS dan UAS", r: 1, x: 1.2 },
  { key: "kas", label: "Kas", desc: "Saldo, pemasukan, dan pengeluaran kas", r: 5, x: 3.4 },
  { key: "tautan", label: "Tautan", desc: "Tautan penting & alat bantu kelas", r: 9, x: 1.8 }
];

// Pengaturan, Kredit, dan Autentikasi dibuka dari tombol kanan atas, bukan dari menu
const PENGATURAN = { key: "pengaturan", label: "Pengaturan" };
const KREDIT = { key: "kredit", label: "Kredit" };
const MASUK = { key: "masuk", label: "Masuk" };
const PROFIL = { key: "profil", label: "Profil Saya" };

const $ = (s) => document.querySelector(s);
// Mengubah alamat (tautan langsung) tanpa memuat ulang. Di lingkungan tertentu
// (mis. pratinjau dalam iframe tertutup) peramban melarangnya; abaikan saja.
const setUrl = (url) => { try { history.replaceState(null, "", url); } catch {} };
const menuEl = $("#menu");
const panel = $("#panel");
const body = $("#panel-body");

// Hiasan latar tidak menunggu data
const { makePanels, ringkas, esc, fitWordmark, clock, initMusic } = window.SDT;
fitWordmark();
clock();
initMusic();

// ---------- Menu ----------
MENU.forEach((m, i) => {
  const li = document.createElement("li");
  li.style.setProperty("--i", i);
  // Tautan biasa: bisa dibuka di tab baru atau disalin; klik biasa membuka panel di tempat
  li.innerHTML = `<a class="item" href="#${m.key}" aria-haspopup="dialog" data-i="${i}" style="--r:${m.r}deg;--x:${m.x}vw"><span class="txt">${esc(m.label)}</span><span class="item-desc">${esc(m.desc)}</span><span class="item-arrow" aria-hidden="true">&rarr;</span></a>`;
  menuEl.appendChild(li);
});

// ---------- Navigasi Cepat Global (Quick-Nav Bar: Atas di Desktop, Bawah di Ponsel) ----------
const quickNav = document.createElement("nav");
quickNav.className = "quick-nav";
quickNav.id = "quick-nav";
quickNav.setAttribute("aria-label", "Navigasi cepat antar menu");

const qnLinks = document.createElement("div");
qnLinks.className = "qn-links";
const qnUtils = document.createElement("div");
qnUtils.className = "qn-utils";

function makeQnBtn(key, label, cls = "", parent = qnLinks) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = cls ? `qn-btn ${cls}` : "qn-btn";
  btn.setAttribute("data-qnav", key);
  const sp = document.createElement("span");
  sp.textContent = label;
  btn.appendChild(sp);
  parent.appendChild(btn);
  return btn;
}
makeQnBtn("home", "\u2190 Beranda", "home");
MENU.forEach((m) => makeQnBtn(m.key, m.label));
const qnAuthBtn = makeQnBtn("akun", "Masuk", "util qn-auth", qnUtils);
makeQnBtn("pengaturan", "\u2699 Setelan", "util", qnUtils);
quickNav.appendChild(qnLinks);
quickNav.appendChild(qnUtils);
document.body.appendChild(quickNav);

let activePanelKey = null;
function syncQuickNav(key) {
  const rawKey = key !== undefined
    ? key
    : (document.body.classList.contains("open") && activePanelKey)
      || (window.KS && window.KS.isOpen() && "rangkuman")
      || (window.KAS && window.KAS.isOpen() && "kas")
      || null;
  const currentKey = (rawKey === MASUK.key || rawKey === PROFIL.key) ? "akun" : rawKey;
  quickNav.querySelectorAll(".qn-btn").forEach((b) => {
    const active = b.getAttribute("data-qnav") === currentKey;
    if (active) {
      b.setAttribute("aria-current", "page");
      try { b.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" }); } catch {}
    } else {
      b.removeAttribute("aria-current");
    }
  });
}
window.SDT.syncQuickNav = syncQuickNav;

quickNav.addEventListener("click", (e) => {
  const btn = e.target.closest(".qn-btn");
  if (!btn) return;
  const target = btn.getAttribute("data-qnav");
  if (target === "home") {
    closePanel();
    if (window.KS && window.KS.close) window.KS.close();
    if (window.KAS && window.KAS.close) window.KAS.close();
    syncQuickNav(null);
    return;
  }
  if (target === "akun") {
    if (document.body.classList.contains("open") && (activePanelKey === MASUK.key || activePanelKey === PROFIL.key)) {
      closePanel();
      return;
    }
    const isLog = window.SDT.auth && window.SDT.auth.state && window.SDT.auth.state.isLoggedIn;
    openPanel(isLog ? PROFIL.key : MASUK.key, btn);
    return;
  }
  if (target === "pengaturan") {
    if (document.body.classList.contains("open") && activePanelKey === PENGATURAN.key) {
      closePanel();
      return;
    }
    openPanel(PENGATURAN.key, btn);
    return;
  }
  const idx = MENU.findIndex((m) => m.key === target);
  if (idx >= 0) select(idx, false);
  if (target === "rangkuman" || target === "kas") {
    closePanel();
    if (target === "rangkuman" && window.KAS && window.KAS.close) window.KAS.close();
    if (target === "kas" && window.KS && window.KS.close) window.KS.close();
    openPanel(target);
  } else {
    if (window.KS && window.KS.close) window.KS.close();
    if (window.KAS && window.KAS.close) window.KAS.close();
    openPanel(target);
  }
});
const items = [...menuEl.querySelectorAll(".item")];
let current = 0;
let lastOpener = null;
let panels = null; // diisi setelah data termuat
let pendingKey = null, pendingArg; // panel (dan tabnya) yang diminta sebelum data siap

function select(i, focus = true) {
  current = (i + items.length) % items.length;
  items.forEach((el, j) => {
    el.classList.toggle("on", j === current);
    el.setAttribute("aria-current", j === current ? "true" : "false");
  });
  $("#cmd-title").textContent = MENU[current].desc;
  $("#ghost").textContent = MENU[current].label;   // kata besar di latar ikut pilihan
  if (focus) items[current].focus({ preventScroll: true });
}

items.forEach((el, i) => {
  el.addEventListener("mouseenter", () => select(i, false));
  el.addEventListener("focus", () => { if (current !== i) select(i, false); });
  el.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // biarkan buka di tab baru
    e.preventDefault();
    select(i, false);
    const buka = () => openPanel(MENU[i].key, el);
    // Sapuan pita JRPG untuk tampilan panggung layar penuh (Rangkuman & Kas); panel samping cukup bergeser masuk
    if ((MENU[i].key === "kas" || MENU[i].key === "rangkuman") && window.SDT && window.SDT.sapu) {
      window.SDT.sapu(buka);
    } else {
      buka();
    }
  });
});

// ---------- Panel ----------
function show(key, arg) {
  const m = MENU.find((x) => x.key === key) ||
    (key === KREDIT.key ? KREDIT : key === MASUK.key ? MASUK : key === PROFIL.key ? PROFIL : PENGATURAN);
  $("#panel-title").textContent = m.label;
  $("#panel-head").dataset.ghost = m.label;
  fitTitle();
  if (!panels) {
    $("#panel-sub").textContent = "Memuat data\u2026";
    body.innerHTML = "";
    pendingKey = key; pendingArg = arg;
    return;
  }
  const view = panels[key](arg, (day) => {
    show(key, day);
    body.querySelector(`[data-day="${day}"]`)?.focus();
  });
  $("#panel-sub").textContent = view.sub || "";
  body.innerHTML = view.html;
  if (view.after) view.after(body);
}

// Judul panel dikecilkan bila tidak muat, agar tombol Tutup tidak terdorong keluar layar
function fitTitle() {
  const t = $("#panel-title");
  t.style.fontSize = "";
  let size = parseFloat(getComputedStyle(t).fontSize);
  while (t.scrollWidth > t.clientWidth + 1 && size > 14) { size -= 1; t.style.fontSize = size + "px"; }
}
addEventListener("resize", () => document.body.classList.contains("open") && fitTitle());
if (document.fonts) document.fonts.ready.then(() => document.body.classList.contains("open") && fitTitle());

const subViewOpen = () => (window.KS && window.KS.isOpen()) || (window.KAS && window.KAS.isOpen());

function openPanel(key, opener) {
  // Rangkuman dan Kas punya tampilan panggung layar penuh sendiri, bukan panel geser
  if (key === "rangkuman") {
    closePanel();
    if (window.KAS && window.KAS.close) window.KAS.close();
    window.KS.open("");
    syncQuickNav("rangkuman");
    return;
  }
  if (key === "kas" && window.KAS && window.KAS.open) {
    closePanel();
    if (window.KS && window.KS.close) window.KS.close();
    window.KAS.open("mutasi");
    syncQuickNav("kas");
    return;
  }
  activePanelKey = key;
  lastOpener = opener || items[MENU.findIndex((m) => m.key === key)];
  show(key);
  document.body.classList.add("open");
  menuEl.setAttribute("inert", "");
  // Pengaturan/Kredit/Masuk/Profil bisa dibuka di atas Rangkuman atau Kas tanpa menimpa hash panggung
  if (location.hash !== "#" + key && !subViewOpen()) setUrl("#" + key);
  syncQuickNav(key);
  setTimeout(() => (body.querySelector(".tab[aria-selected='true'], .search, .switch") || $("#close")).focus(), 60);
}

function closePanel() {
  if (!document.body.classList.contains("open")) return;
  document.body.classList.remove("open");
  activePanelKey = null;
  if (!subViewOpen()) {
    menuEl.removeAttribute("inert");
    setUrl(location.pathname + location.search);
  }
  syncQuickNav();
  if (lastOpener && !subViewOpen()) lastOpener.focus({ preventScroll: true });
}

$("#close").addEventListener("click", closePanel);
$("#backdrop").addEventListener("click", closePanel);

// ---------- Tautan langsung: index.html#jadwal ----------
function fromHash() {
  const key = location.hash.slice(1);
  if (key === "rangkuman" || key.startsWith("rangkuman/")) {
    select(MENU.findIndex((m) => m.key === "rangkuman"), false);
    closePanel(); // panel lain tidak boleh tertinggal di atas Rangkuman
    if (window.KAS && window.KAS.close) window.KAS.close();
    window.KS.open(key.split("/").slice(1).join("/"));
    return;
  }
  if (key === "kalkulator" || key === "statdas") {
    if (window.SDT && window.SDT.openCalculator) window.SDT.openCalculator();
    return;
  }
  if (key === PENGATURAN.key) { openPanel(key, settingsBtn); return; }
  if (key === KREDIT.key || key === "credit") { openPanel(KREDIT.key, creditsBtn); return; }
  if (key === "masuk" || key === "login") {
    const isLog = window.SDT.auth && window.SDT.auth.state && window.SDT.auth.state.isLoggedIn;
    openPanel(isLog ? PROFIL.key : MASUK.key, authBtn);
    return;
  }
  if (key === "profil" || key === "profile" || key === "akun") {
    openPanel(PROFIL.key, authBtn);
    return;
  }
  // Tautan lama #kalender: kalender kini tab di panel Jadwal
  if (key === "kalender") { select(0, false); openPanel("jadwal"); show("jadwal", "kalender"); return; }
  if (key === "anggota" || key.startsWith("anggota/")) {
    const nim = key.split("/")[1] || null;
    select(MENU.findIndex((m) => m.key === "anggota"), false);
    openPanel("anggota");
    if (nim) show("anggota", nim);
    return;
  }
  if (key === "tugas" || key.startsWith("tugas/")) {
    const tab = key.split("/")[1] || "aktif";
    select(MENU.findIndex((m) => m.key === "tugas"), false);
    openPanel("tugas");
    if (tab) show("tugas", tab);
    return;
  }
  if (key === "kas" || key.startsWith("kas/")) {
    const sub = key.split("/")[1] || "mutasi";
    select(MENU.findIndex((m) => m.key === "kas"), false);
    closePanel();
    if (window.KS && window.KS.close) window.KS.close();
    if (window.KAS && window.KAS.open) {
      window.KAS.open(sub, Boolean(key.split("/")[1]));
    } else {
      openPanel("kas");
      show("kas", sub);
    }
    return;
  }
  const i = MENU.findIndex((m) => m.key === key);
  if (i >= 0) {
    if (window.KAS && window.KAS.close) window.KAS.close();
    if (window.KS && window.KS.close) window.KS.close();
    select(i, false);
    openPanel(key);
  }
}
addEventListener("hashchange", fromHash);

// ---------- Keyboard ----------
document.addEventListener("keydown", (e) => {
  const open = document.body.classList.contains("open");
  if (e.key === "Escape") { closePanel(); return; }
  if (open) {
    if (e.key === "Tab") { // jaga fokus tetap di dalam panel
      const f = [...panel.querySelectorAll("button:not([tabindex='-1']), input, select, textarea, summary, a[href]")];
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    return;
  }
  if (e.target.closest && e.target.closest("input, textarea")) return;
  if (["ArrowDown", "s", "S"].includes(e.key)) { e.preventDefault(); select(current + 1); }
  if (["ArrowUp", "w", "W"].includes(e.key)) { e.preventDefault(); select(current - 1); }
  if (e.key === "m" || e.key === "M") setelan("gerak", !document.body.classList.contains("gerak"));
});

// ---------- Pengaturan: sakelar yang diingat peramban; semuanya mati secara bawaan ----------
// Setiap sakelar memasang/melepas satu kelas pada <body>; tampilannya diatur CSS.
const SETELAN = [
  { kelas: "gerak", label: "Animasi latar", ket: "Gelembung, cahaya, dan serpihan bergerak. Biarkan mati bila situs terasa berat. Tombol M di Beranda." },
  { kelas: "ringan", label: "Mode ringan", ket: "Menyembunyikan efek cahaya air agar lebih lancar di perangkat lama." },
  { kelas: "navy", label: "Panel biru tua", ket: "Warna panel lebih gelap, biru tua." }
];
function setelan(kelas, on) {
  document.body.classList.toggle(kelas, on);
  try { localStorage.setItem("setelan-" + kelas, on ? "1" : "0"); } catch {}
}
SETELAN.forEach((s) => {
  let on = false;
  let saved = null;
  try { saved = localStorage.getItem("setelan-" + s.kelas); } catch {}
  on = saved === null ? s.kelas === "ringan" && ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4) : saved === "1";
  document.body.classList.toggle(s.kelas, on);
});
const settingsBtn = $("#settings");
const creditsBtn = $("#credits");
const authBtn = $("#auth-btn");

settingsBtn.addEventListener("click", () => openPanel(PENGATURAN.key, settingsBtn));
if (creditsBtn) creditsBtn.addEventListener("click", () => openPanel(KREDIT.key, creditsBtn));
if (authBtn) {
  authBtn.addEventListener("click", () => {
    const isLog = window.SDT.auth && window.SDT.auth.state && window.SDT.auth.state.isLoggedIn;
    openPanel(isLog ? PROFIL.key : MASUK.key, authBtn);
  });
}

// Reaktif: perbarui tombol auth di Beranda (.top-actions) & bar navigasi global (#quick-nav) saat status login berubah
if (window.SDT && window.SDT.auth && window.SDT.auth.onAuthChange) {
  window.SDT.auth.onAuthChange((st) => {
    const loggedIn = Boolean(st.isLoggedIn && st.profile);
    const shortName = loggedIn ? (st.profile.nama_lengkap || "User").split(" ")[0] : "";
    const roleText = loggedIn ? String(st.role || "user").toUpperCase() : "";
    const roleCls = st.role === "admin" ? "admin" : "";

    if (authBtn) {
      const labelSpan = authBtn.querySelector("span");
      if (labelSpan) {
        authBtn.classList.toggle("logged-in", loggedIn);
        labelSpan.replaceChildren();
        if (loggedIn) {
          labelSpan.appendChild(document.createTextNode(`\uD83D\uDC64 ${shortName}`));
          const pill = document.createElement("span");
          pill.className = roleCls ? `role-pill ${roleCls}` : "role-pill";
          pill.textContent = roleText;
          labelSpan.appendChild(pill);
        } else {
          labelSpan.textContent = "Masuk";
        }
      }
    }

    if (qnAuthBtn) {
      const qSpan = qnAuthBtn.querySelector("span");
      if (qSpan) {
        qnAuthBtn.classList.toggle("logged-in", loggedIn);
        qSpan.replaceChildren();
        if (loggedIn) {
          qSpan.appendChild(document.createTextNode(`\uD83D\uDC64 ${shortName}`));
          const pill = document.createElement("span");
          pill.className = roleCls ? `qn-role ${roleCls}` : "qn-role";
          pill.textContent = roleText;
          qSpan.appendChild(pill);
        } else {
          qSpan.textContent = "Masuk";
        }
      }
    }
  });
}
const teks = (on) => (on ? "Nyala" : "Mati");
function panelPengaturan() {
  return {
    sub: "Disimpan di peramban ini",
    html: `
      <ul class="list set">${SETELAN.map((s, i) => `<li style="--i:${i}"><div><h3 id="set-${s.kelas}">${s.label}</h3><p>${s.ket}</p></div><button type="button" class="switch" role="switch" data-kelas="${s.kelas}" aria-labelledby="set-${s.kelas}" aria-checked="${document.body.classList.contains(s.kelas)}">${teks(document.body.classList.contains(s.kelas))}</button></li>`).join("")}</ul>
      <div class="set-credits-box">
        <div>
          <h3 class="set-credits-title">Kredit Pembuat Website</h3>
          <p class="set-credits-desc">Dikembangkan oleh mahasiswa Sains Data Terapan A</p>
        </div>
        <button type="button" class="kas-btn kas-btn-sm" id="btn-goto-credits"><span>Lihat Tim Pengembang &rarr;</span></button>
      </div>
    `,
    after(el) {
      el.querySelectorAll(".switch").forEach((b) => b.addEventListener("click", () => {
        const on = b.getAttribute("aria-checked") !== "true";
        setelan(b.dataset.kelas, on);
        b.setAttribute("aria-checked", String(on));
        b.textContent = teks(on);
      }));
      el.querySelector("#btn-goto-credits")?.addEventListener("click", () => {
        openPanel(KREDIT.key, creditsBtn);
      });
    }
  };
}

select(0, false);
fromHash();

// ---------- Data (dari data/*.js) ----------
const DATA = window.DATA || {};
const ambil = (k) => DATA[k]
  ? { data: DATA[k], error: null }
  : { data: null, error: `Berkas data/${k}.js tidak terbaca. Mungkin ada salah ketik (koma atau tanda kutip) atau berkasnya terhapus.` };
const kelas = ambil("kelas");
if (kelas.data && kelas.data.nama) document.title = kelas.data.nama;
const semua = { kelas, jadwal: ambil("jadwal"), anggota: ambil("anggota"), tugas: ambil("tugas"), tautan: ambil("tautan"), kas: ambil("kas"), semester: DATA.rangkuman && DATA.rangkuman.semester };
panels = makePanels(semua);
panels.pengaturan = panelPengaturan;
// Ringkasan hari ini di bawah jam; diperbarui tiap menit
const gambarRingkas = () => { $("#today").innerHTML = ringkas(semua, semua.semester).map(([a, b]) => `<span><b>${esc(a)}</b>${esc(b)}</span>`).join(""); };
gambarRingkas();
setInterval(gambarRingkas, 60000);

// Preload data dinamis dari Appwrite Cloud agar Ringkasan Beranda, Kalender, dan Jadwal Pengganti langsung akurat
if (window.SDT && window.SDT.services) {
  const svc = window.SDT.services;
  window.SDT.services_cache = window.SDT.services_cache || {};
  Promise.all([
    svc.listAssignments().catch(() => []),
    svc.listScheduleOverrides().catch(() => []),
    svc.listProfiles().catch(() => [])
  ]).then(([assignments, overrides, profiles]) => {
    if (Array.isArray(assignments) && assignments.length) {
      window.SDT.services_cache.assignments = assignments;
      semua.tugas.data = assignments.map((t) => ({
        jenis: "tugas",
        judul: t.judul,
        matkul: t.subject_id || "",
        isi: t.deskripsi || "",
        tenggat: t.deadline || "",
        tautan: t.link_pengumpulan || "",
        status: t.status || "aktif"
      }));
      gambarRingkas();
    }
    if (Array.isArray(overrides)) {
      window.SDT.services_cache.overrides = overrides;
    }
    if (Array.isArray(profiles) && profiles.length) {
      window.SDT.services_cache.profiles = profiles;
    }
  }).catch(() => {});
}
if (pendingKey && document.body.classList.contains("open")) show(pendingKey, pendingArg);
pendingKey = null;
})();
