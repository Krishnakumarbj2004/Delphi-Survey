// ====== EDIT THESE ======
window.CONFIG = {
  // Leave as-is to run in DEMO mode (data kept in this browser only, for testing).
  SUPABASE_URL: "https://sjfwxymvqjlodijzwrwi.supabase.co",          // e.g. https://abcd1234.supabase.co
  SUPABASE_ANON_KEY: "sb_publishable_q4tNyMClPMiqQHxOhlSqmw_JsIJU5i2",
  ADMIN_PASSCODE: "admin123",                 // CHANGE THIS
  EXPECTED_PARTICIPANTS: 100,
  SURVEY_ID: "event1",                        // change to start a fresh round without deleting data
  QUESTIONS: [
    { id: 1, text: "Question 1: By 2035, breakthroughs emerging from the convergence of scientific disciplines will have greater technological impact than breakthroughs originating within individual disciplines." },
    { id: 2, text: "Question 2: By 2035, artificial intelligence will contribute more to the advancement of quantum technologies than quantum technologies will contribute to the advancement of artificial intelligence." }
  ],
  OPTIONS: ["Strongly agree", "Agree", "Neutral", "Disagree", "Strongly disagree"]
};
