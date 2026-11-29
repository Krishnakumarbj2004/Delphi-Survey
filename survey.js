(function () {
  const C = window.CONFIG, $ = id => document.getElementById(id);
  const SKEY = "survey_state_" + C.SURVEY_ID;
  let state;
  try { state = JSON.parse(localStorage.getItem(SKEY)); } catch (e) {}
  if (!state || !state.device_id) state = { device_id: crypto.randomUUID ? crypto.randomUUID() : uuidFallback(), answered: {} };
  const save = () => localStorage.setItem(SKEY, JSON.stringify(state));
  save();
  function uuidFallback() { // for old/non-secure-context browsers
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); });
  }

  let idx = 0;
  function computeIdx() {
    idx = C.QUESTIONS.findIndex(q => !state.answered[q.id]);
    if (idx === -1) idx = C.QUESTIONS.length; // all done
  }

  function show() {
    $("msg").textContent = "";
    if (idx >= C.QUESTIONS.length) { $("form").classList.add("hidden"); $("done").classList.remove("hidden"); $("progress").textContent = ""; return; }
    const q = C.QUESTIONS[idx];
    $("progress").textContent = `Question ${idx + 1} of ${C.QUESTIONS.length}`;
    $("qtext").textContent = q.text;
    $("options").innerHTML = "";
    C.OPTIONS.forEach(o => {
      const l = document.createElement("label"); l.className = "opt";
      const r = document.createElement("input"); r.type = "radio"; r.name = "ans"; r.value = o;
      r.onchange = () => { $("submit").disabled = false; };
      l.append(r, document.createTextNode(o)); $("options").append(l);
    });
    $("submit").disabled = true; $("submit").classList.remove("hidden"); $("next").classList.add("hidden");
  }

  $("submit").onclick = async () => {
    const sel = document.querySelector('input[name="ans"]:checked');
    if (!sel) return;
    const btn = $("submit"); btn.disabled = true; btn.textContent = "Submitting…";
    const q = C.QUESTIONS[idx];
    const res = await DB.insert(state.device_id, q.id, sel.value);
    btn.textContent = "Submit";
    if (!res.ok) { // network/db failure: keep selection, allow retry
      btn.disabled = false;
      console.error("submit failed:", res.error);
      if (!(await DB.isOpen())) { closedUI(); return; }
      $("msg").textContent = "Couldn't send (check your connection). Please tap Submit again." + (res.error ? " [" + res.error.slice(0, 80) + "]" : "");
      return;
    }
    state.answered[q.id] = true; save();
    document.querySelectorAll('input[name="ans"]').forEach(i => i.disabled = true);
    btn.classList.add("hidden");
    $("msg").className = "msg ok";
    $("msg").textContent = res.duplicate ? "You already answered this one — your first answer was kept." : "Answer submitted ✔";
    // small delay so a fast double-tap on Submit can't land on the Next button that takes its place
    if (idx + 1 < C.QUESTIONS.length) setTimeout(() => $("next").classList.remove("hidden"), 700);
    else { idx++; setTimeout(() => { $("msg").className = "msg"; show(); }, 900); }
  };
  $("next").onclick = () => { idx++; $("msg").className = "msg"; show(); };
  // The server is the source of truth: if the admin cleared responses, this phone may answer again.
  $("form").classList.add("hidden");
  DB.myAnswered(state.device_id).then(list => {
    if (list) { state.answered = {}; list.forEach(id => state.answered[id] = true); save(); }
    computeIdx(); $("form").classList.remove("hidden"); $("done").classList.add("hidden"); show();
    DB.isOpen().then(open => { if (!open && idx < C.QUESTIONS.length) closedUI(); });
  });
  function closedUI() { $("form").classList.add("hidden"); $("msg").className = "msg"; $("progress").textContent = "";
    $("done").classList.remove("hidden"); $("done").textContent = "This survey is currently closed."; }
})();
