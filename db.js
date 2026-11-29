// Storage abstraction: Supabase when configured, otherwise DEMO mode (localStorage + BroadcastChannel).
(function () {
  const C = window.CONFIG;
  const demo = !C.SUPABASE_URL || C.SUPABASE_URL.startsWith("YOUR_") || !window.supabase;
  const KEY = "survey_demo_rows_" + C.SURVEY_ID;
  let sb = null;
  if (!demo) sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);

  function readDemo() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } }

  const DB = {
    demo,
    // returns {ok:true} | {ok:true,duplicate:true} | {ok:false,error}
    async insert(device_id, question_id, answer) {
      if (demo) {
        const rows = readDemo();
        if (rows.some(r => r.device_id === device_id && r.question_id === question_id))
          return { ok: true, duplicate: true };
        rows.push({ device_id, question_id, answer });
        localStorage.setItem(KEY, JSON.stringify(rows));
        try { new BroadcastChannel("survey").postMessage("change"); } catch (e) {}
        return { ok: true };
      }
      try {
        const { error } = await sb.from("responses")
          .insert({ survey_id: C.SURVEY_ID, device_id, question_id, answer });
        if (!error) return { ok: true };
        if (error.code === "23505") return { ok: true, duplicate: true };
        return { ok: false, error: error.message };
      } catch (e) { return { ok: false, error: String(e) }; }
    },
    // returns array of {question_id, answer} or null on failure
    async fetchAll() {
      if (demo) return readDemo();
      try {
        const { data, error } = await sb.from("responses")
          .select("question_id,answer,device_id,created_at").eq("survey_id", C.SURVEY_ID).limit(5000);
        return error ? null : data;
      } catch (e) { return null; }
    },
    // question ids this device has answered on the server, or null if unreachable
    async myAnswered(device_id) {
      if (demo) return readDemo().filter(r => r.device_id === device_id).map(r => r.question_id);
      try {
        const { data, error } = await sb.from("responses").select("question_id")
          .eq("survey_id", C.SURVEY_ID).eq("device_id", device_id);
        return error ? null : data.map(r => r.question_id);
      } catch (e) { return null; }
    },
    async isOpen() {
      if (demo) return localStorage.getItem(KEY + "_closed") !== "1";
      try { const { data, error } = await sb.rpc("survey_is_open", { p_survey: C.SURVEY_ID }); return error ? true : data !== false; }
      catch (e) { return true; }
    },
    // admin ops: return {ok:true,n} | {ok:false,error}
    async setOpen(pass, open) {
      if (demo) { localStorage.setItem(KEY + "_closed", open ? "0" : "1"); return { ok: true }; }
      const { error } = await sb.rpc("admin_set_open", { p_pass: pass, p_survey: C.SURVEY_ID, p_open: open });
      return error ? { ok: false, error: error.message } : { ok: true };
    },
    async clear(pass, qid) { // qid null = all questions
      if (demo) {
        const rows = readDemo(), keep = qid == null ? [] : rows.filter(r => r.question_id !== qid);
        localStorage.setItem(KEY, JSON.stringify(keep));
        try { new BroadcastChannel("survey").postMessage("change"); } catch (e) {}
        return { ok: true, n: rows.length - keep.length };
      }
      const { data, error } = await sb.rpc("admin_clear", { p_pass: pass, p_survey: C.SURVEY_ID, p_question: qid });
      return error ? { ok: false, error: error.message } : { ok: true, n: data };
    },
    // calls cb() whenever something may have changed
    subscribe(cb) {
      if (demo) { try { new BroadcastChannel("survey").onmessage = cb; } catch (e) {} return; }
      sb.channel("responses-" + C.SURVEY_ID)
        .on("postgres_changes", { event: "*", schema: "public", table: "responses" }, cb)
        .subscribe();
    }
  };
  window.DB = DB;
})();
