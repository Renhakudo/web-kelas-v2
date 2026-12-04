// transisi.js: transisi ala menu gim JRPG saat berpindah tampilan layar penuh.
// Empat pita miring (putih, aqua, biru, tinta) menyapu menutup layar; tampilan baru
// dibangun saat layar tertutup penuh, lalu pita menyapu keluar ke arah yang sama.
// Hanya memakai transform via Web Animations API (GPU-accelerated) & menghormati prefers-reduced-motion.
(function () {
  const el = document.createElement("div");
  el.className = "sapu";
  el.setAttribute("aria-hidden", "true");
  const pita = [];
  for (let i = 0; i < 4; i++) {
    const strip = document.createElement("i");
    el.appendChild(strip);
    pita.push(strip);
  }
  document.body.appendChild(el);

  const MASUK = "cubic-bezier(.16, 1, .3, 1)";
  const KELUAR = "cubic-bezier(.7, 0, .84, 0)";
  const geser = (x) => `translateX(${x}) skewX(-16deg)`;
  let sibuk = false;

  async function sapu(ganti) {
    if (sibuk) return;
    if (!el.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ganti();
      return;
    }
    sibuk = true;
    el.classList.add("on");
    try {
      const masuk = pita.map((p, i) => p.animate(
        [{ transform: geser("-115%") }, { transform: geser("0") }],
        { duration: 230, delay: i * 40, easing: MASUK, fill: "forwards" }
      ));
      await masuk[masuk.length - 1].finished;
      ganti();
      const keluar = pita.slice().reverse().map((p, i) => p.animate(
        [{ transform: geser("0") }, { transform: geser("115%") }],
        { duration: 280, delay: 70 + i * 40, easing: KELUAR, fill: "forwards" }
      ));
      await keluar[keluar.length - 1].finished;
    } finally {
      el.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      el.classList.remove("on");
      sibuk = false;
    }
  }

  window.SDT = window.SDT || {};
  window.SDT.sapu = sapu;
})();
