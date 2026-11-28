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
          .select("question_id,answer").eq("survey_id", C.SURVEY_ID).limit(5000);
        return error ? null : data;
      } catch (e) { return null; }
    },
    // calls cb() whenever something may have changed
    subscribe(cb) {
      if (demo) { try { new BroadcastChannel("survey").onmessage = cb; } catch (e) {} return; }
      sb.channel("responses-" + C.SURVEY_ID)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "responses" }, cb)
        .subscribe();
    }
  };
  window.DB = DB;
})();
