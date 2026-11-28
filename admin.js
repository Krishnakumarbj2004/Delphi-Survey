(function () {
  const C = window.CONFIG, $ = id => document.getElementById(id);
  const COLORS = ["#1a7f37", "#7bc96f", "#f2c94c", "#f2994a", "#d93025"];
  const charts = {};
  function login() {
    if ($("pass").value !== C.ADMIN_PASSCODE) { $("gmsg").textContent = "Wrong passcode"; return; }
    sessionStorage.setItem("admin_ok", "1"); start();
  }
  $("login").onclick = login;
  $("pass").onkeydown = e => { if (e.key === "Enter") login(); };
  if (sessionStorage.getItem("admin_ok")) start();

  function start() {
    $("gate").classList.add("hidden"); $("dash").classList.remove("hidden");
    C.QUESTIONS.forEach(q => {
      const card = document.createElement("div"); card.className = "card";
      card.innerHTML = `<h1>${q.text.replace(/</g, "&lt;")}</h1><div class="muted" id="n${q.id}"></div><canvas id="c${q.id}"></canvas>`;
      $("charts").append(card);
      charts[q.id] = new Chart($("c" + q.id), {
        type: "pie",
        data: { labels: C.OPTIONS, datasets: [{ data: C.OPTIONS.map(() => 0), backgroundColor: COLORS }] },
        options: { animation: { duration: 250 }, plugins: { legend: { position: "bottom" },
          tooltip: { callbacks: { label: c => `${c.label}: ${c.raw}` } } } }
      });
    });
    refresh();
    DB.subscribe(refresh);             // realtime push
    setInterval(refresh, 4000);        // safety net if websocket drops
    if (DB.demo) $("status").textContent = "⚠ DEMO mode (no Supabase configured) – data is local to this browser";
  }

  let busy = false;
  async function refresh() {
    if (busy) return; busy = true;
    const rows = await DB.fetchAll();
    busy = false;
    if (!rows) { $("status").textContent = "⚠ Connection problem – retrying…"; return; }
    if (!DB.demo) $("status").textContent = "● Live · updated " + new Date().toLocaleTimeString();
    // recompute from scratch each time => no drift from missed/duplicate realtime events
    const counts = {}; C.QUESTIONS.forEach(q => counts[q.id] = C.OPTIONS.map(() => 0));
    rows.forEach(r => { const i = C.OPTIONS.indexOf(r.answer); if (counts[r.question_id] && i >= 0) counts[r.question_id][i]++; });
    C.QUESTIONS.forEach(q => {
      charts[q.id].data.datasets[0].data = counts[q.id]; charts[q.id].update();
      const n = counts[q.id].reduce((a, b) => a + b, 0);
      $("n" + q.id).textContent = `${n} / ${C.EXPECTED_PARTICIPANTS} responses`;
    });
  }
})();
