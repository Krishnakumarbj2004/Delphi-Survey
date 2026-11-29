(function () {
  const C = window.CONFIG, $ = id => document.getElementById(id);
  const COLORS = ["#1a7f37", "#7bc96f", "#f2c94c", "#f2994a", "#d93025"];
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const PREF = "admin_prefs_" + C.SURVEY_ID;
  const prefs = Object.assign({ chart: "pie", expected: C.EXPECTED_PARTICIPANTS }, JSON.parse(localStorage.getItem(PREF) || "{}"));
  const savePrefs = () => localStorage.setItem(PREF, JSON.stringify(prefs));
  const charts = {}; let rows = [], isOpen = true, pass = "";

  function login() {
    if ($("pass").value !== C.ADMIN_PASSCODE) { $("gmsg").textContent = "Wrong passcode"; return; }
    sessionStorage.setItem("admin_ok", C.ADMIN_PASSCODE); start();
  }
  $("login").onclick = login;
  $("pass").onkeydown = e => { if (e.key === "Enter") login(); };
  if (sessionStorage.getItem("admin_ok") === C.ADMIN_PASSCODE) start();

  function start() {
    pass = C.ADMIN_PASSCODE;
    $("gate").classList.add("hidden"); $("dash").classList.remove("hidden");
    const tabs = C.QUESTIONS.map(q => ({ key: "q" + q.id, label: "Question " + q.id }));
    tabs.push({ key: "set", label: "⚙ Settings" });
    tabs.forEach(t => {
      const b = document.createElement("button"); b.textContent = t.label; b.dataset.k = t.key; b.onclick = () => go(t.key);
      $("tabs").append(b);
    });
    C.QUESTIONS.forEach(q => {
      const p = document.createElement("div"); p.id = "p_q" + q.id; p.className = "hidden";
      p.innerHTML = `<div class="card" style="text-align:center"><h1>${esc(q.text)}</h1>
        <div class="muted" id="n${q.id}"></div><canvas id="c${q.id}"></canvas>
        <table class="res" id="t${q.id}"></table></div>`;
      $("pages").append(p);
    });
    buildSettings();
    go(sessionStorage.getItem("admin_tab") || "q" + C.QUESTIONS[0].id);
    refresh(); DB.subscribe(refresh); setInterval(refresh, 4000);
    DB.isOpen().then(o => { isOpen = o; paintOpen(); });
  }

  function go(k) {
    if (!document.getElementById("p_" + k)) k = "q" + C.QUESTIONS[0].id;
    sessionStorage.setItem("admin_tab", k);
    document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.k === k));
    document.querySelectorAll("#pages > div").forEach(p => p.classList.toggle("hidden", p.id !== "p_" + k));
    paint();
  }

  function counts() {
    const c = {}; C.QUESTIONS.forEach(q => c[q.id] = C.OPTIONS.map(() => 0));
    rows.forEach(r => { const i = C.OPTIONS.indexOf(r.answer); if (c[r.question_id] && i >= 0) c[r.question_id][i]++; });
    return c;
  }

  function paint() {
    const c = counts();
    C.QUESTIONS.forEach(q => {
      const n = c[q.id].reduce((a, b) => a + b, 0), cv = $("c" + q.id);
      if (!cv.offsetParent && !charts[q.id]) return; // build lazily when its tab is visible
      const type = prefs.chart;
      if (charts[q.id] && charts[q.id].config.type !== type) { charts[q.id].destroy(); charts[q.id] = null; }
      if (!charts[q.id]) charts[q.id] = new Chart(cv, {
        type, data: { labels: C.OPTIONS, datasets: [{ data: c[q.id], backgroundColor: COLORS }] },
        options: { animation: { duration: 250 }, scales: type === "bar" ? { y: { beginAtZero: true, ticks: { precision: 0 } } } : {},
          plugins: { legend: { display: type === "pie", position: "bottom" } } }
      });
      charts[q.id].data.datasets[0].data = c[q.id]; charts[q.id].update();
      $("n" + q.id).textContent = `${n} / ${prefs.expected} responses`;
      $("t" + q.id).innerHTML = "<tr><th>Option</th><th>Votes</th><th>%</th></tr>" + C.OPTIONS.map((o, i) =>
        `<tr><td><span class="sw" style="background:${COLORS[i]}"></span>${esc(o)}</td><td>${c[q.id][i]}</td><td>${n ? Math.round(c[q.id][i] * 100 / n) : 0}%</td></tr>`).join("");
    });
    paintSettings(c);
  }

  let busy = false;
  async function refresh() {
    if (busy) return; busy = true;
    const r = await DB.fetchAll(); busy = false;
    if (!r) { $("status").textContent = "⚠ Connection problem – retrying…"; return; }
    rows = r;
    $("status").textContent = DB.demo ? "⚠ DEMO mode – data is local to this browser" : "● Live · updated " + new Date().toLocaleTimeString();
    paint();
  }

  // ---------- Settings page ----------
  function buildSettings() {
    const p = document.createElement("div"); p.id = "p_set"; p.className = "hidden set";
    const base = new URL(".", location.href).href;
    p.innerHTML = `
    <div class="card"><h2>Overview</h2>
      <div class="row" style="gap:28px"><div><div class="big" id="sTotal">0</div><div class="muted">answers</div></div>
      <div><div class="big" id="sDev">0</div><div class="muted">participants</div></div>
      <div><div class="big" id="sPct">0%</div><div class="muted">of expected</div></div></div>
      <p class="muted">Survey ID: <b>${esc(C.SURVEY_ID)}</b> · ${DB.demo ? "DEMO storage" : "Supabase"}</p></div>
    <div class="card"><h2>Survey status</h2><p class="muted">Closed = phones can no longer submit answers (existing results stay).</p>
      <div class="row"><b id="sOpen"></b><button id="bOpen"></button></div><div class="msg" id="mOpen"></div></div>
    <div class="card"><h2>Expected participants</h2><p class="muted">Used for the “x / N responses” counter. Saved in this browser.</p>
      <div class="row"><input type="number" id="iExp" min="1"><button id="bExp">Save</button></div></div>
    <div class="card"><h2>Chart style</h2><div class="row"><select id="sChart"><option value="pie">Pie</option><option value="bar">Bar</option></select></div></div>
    <div class="card"><h2>Export</h2><p class="muted">Download results for records.</p>
      <div class="row"><button class="alt" id="bSum">Summary CSV</button><button class="alt" id="bRaw">All responses CSV</button></div></div>
    <div class="card"><h2>Links</h2>
      <p><a href="${base}index.html" target="_blank">Survey page</a> · <a href="${base}qr.html" target="_blank">QR page (projector)</a></p></div>
    <div class="card"><h2 style="color:#d93025">Clear responses</h2>
      <p class="muted">Permanently deletes votes — use this to wipe test data before the real event. Phones that already answered stay marked as answered locally, so use a new browser/incognito (or change <code>SURVEY_ID</code> in config.js) when re-testing from the same phone.</p>
      <div class="row"><select id="sClr"><option value="all">All questions</option>${C.QUESTIONS.map(q => `<option value="${q.id}">Question ${q.id} only</option>`).join("")}</select>
      <button class="danger" id="bClr">Clear…</button></div><div class="msg" id="mClr"></div></div>
    <div class="card"><h2>Session</h2><div class="row"><button class="alt" id="bRef">Refresh now</button><button class="alt" id="bOut">Log out</button></div></div>`;
    $("pages").append(p);
    $("iExp").value = prefs.expected; $("sChart").value = prefs.chart;
    $("bExp").onclick = () => { const v = parseInt($("iExp").value, 10); if (v > 0) { prefs.expected = v; savePrefs(); paint(); } };
    $("sChart").onchange = e => { prefs.chart = e.target.value; savePrefs(); paint(); };
    $("bRef").onclick = refresh;
    $("bOut").onclick = () => { sessionStorage.clear(); location.reload(); };
    $("bOpen").onclick = async () => {
      const r = await DB.setOpen(pass, !isOpen);
      if (r.ok) { isOpen = !isOpen; paintOpen(); $("mOpen").textContent = ""; }
      else { $("mOpen").className = "msg"; $("mOpen").textContent = "Failed: " + r.error + " (re-run schema.sql in Supabase?)"; }
    };
    $("bClr").onclick = async () => {
      const v = $("sClr").value, label = v === "all" ? "ALL responses" : "responses to Question " + v;
      if (prompt(`This permanently deletes ${label}.\nType DELETE to confirm:`) !== "DELETE") return;
      const r = await DB.clear(pass, v === "all" ? null : +v);
      $("mClr").className = r.ok ? "msg ok" : "msg";
      $("mClr").textContent = r.ok ? `Deleted ${r.n} response(s).` : "Failed: " + r.error + " (re-run schema.sql in Supabase?)";
      refresh();
    };
    $("bSum").onclick = () => {
      const c = counts(), out = [["Question", ...C.OPTIONS, "Total"]];
      C.QUESTIONS.forEach(q => out.push([q.text, ...c[q.id], c[q.id].reduce((a, b) => a + b, 0)]));
      csv("summary", out);
    };
    $("bRaw").onclick = () => csv("responses", [["Question", "Answer", "Participant", "Time"],
      ...rows.map(r => [r.question_id, r.answer, (r.device_id || "").slice(0, 8), r.created_at || ""])]);
    paintOpen();
  }
  function paintOpen() {
    if (!$("sOpen")) return;
    $("sOpen").textContent = isOpen ? "🟢 Open — accepting answers" : "🔴 Closed";
    $("bOpen").textContent = isOpen ? "Close survey" : "Reopen survey";
    $("bOpen").className = isOpen ? "danger" : "";
  }
  function paintSettings(c) {
    if (!$("sTotal")) return;
    const total = rows.length, dev = new Set(rows.map(r => r.device_id)).size || (DB.demo ? new Set(rows.map(r => r.device_id)).size : 0);
    $("sTotal").textContent = total; $("sDev").textContent = dev;
    $("sPct").textContent = Math.round(dev * 100 / prefs.expected) + "%";
  }
  function csv(name, data) {
    const t = data.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([t], { type: "text/csv" }));
    a.download = `${C.SURVEY_ID}-${name}.csv`; a.click();
  }
})();
