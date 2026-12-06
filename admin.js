const { send, body, readSession, db, makeCode, codeHash } = require("../lib/server");
function admin(req, res) {
  const s = readSession(req);
  if (!s || s.role !== "admin") { send(res, 401, { error: "Administrator login required." }); return false; }
  return true;
}
module.exports = async (req, res) => {
  if (!admin(req, res)) return;
  try {
    if (req.method === "GET") {
      const [students, codes, attempts] = await Promise.all([
        db("students?select=id,username,full_name,faculty,department,course,level,admission_number,session,is_free,subscription_expires_at,created_at&order=created_at.desc&limit=500"),
        db("access_codes?select=id,plan,duration_days,issued_to,verified_at,redeemed_at,redeemed_by,created_at&order=created_at.desc&limit=200"),
        db("quiz_attempts?select=id,student_id,department,score,total,quiz_type,created_at&order=created_at.desc&limit=200")
      ]);
      return send(res, 200, { students: students || [], codes: codes || [], attempts: attempts || [] });
    }
    if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });
    const data = await body(req);
    if (data.action === "generate-code") {
      const plans = { week: 7, month: 30, year: 365 };
      const days = plans[data.plan];
      if (!days) return send(res, 400, { error: "Choose a valid subscription plan." });
      let code = makeCode();
      for (let i = 0; i < 4; i++) {
        const exists = await db(`access_codes?code_hash=eq.${codeHash(code)}&select=id`);
        if (!exists?.length) break;
        code = makeCode();
      }
      await db("access_codes", { method: "POST", data: [{ code_hash: codeHash(code), plan: data.plan, duration_days: days, issued_to: data.student_id || null, verified_by: "administrator", verified_at: new Date().toISOString() }] });
      return send(res, 200, { ok: true, code, plan: data.plan, duration_days: days, message: "Copy this code now. It is shown only once." });
    }
    if (data.action === "create-question") {
      const { department, question, options, correct_index, explanation } = data;
      if (!department || !question || !Array.isArray(options) || options.length !== 4 || !Number.isInteger(Number(correct_index)) || Number(correct_index) < 0 || Number(correct_index) > 3)
        return send(res, 400, { error: "Enter a department, question, four options and the correct answer." });
      await db("quiz_questions", { method: "POST", data: [{ department, question, options, correct_index: Number(correct_index), explanation: explanation || "", active: true }] });
      return send(res, 201, { ok: true, message: "Question added successfully." });
    }
    if (data.action === "grant-student") {
      const { student_id, days } = data;
      const n = Number(days);
      if (!student_id || ![7,30,365].includes(n)) return send(res, 400, { error: "Choose a student and a valid duration." });
      const rows = await db(`students?id=eq.${encodeURIComponent(student_id)}&select=subscription_expires_at`);
      if (!rows?.length) return send(res, 404, { error: "Student not found." });
      const now = new Date();
      const old = rows[0].subscription_expires_at && new Date(rows[0].subscription_expires_at) > now ? new Date(rows[0].subscription_expires_at) : now;
      const expiry = new Date(old.getTime() + n * 86400000);
      await db(`students?id=eq.${encodeURIComponent(student_id)}`, { method: "PATCH", data: { subscription_expires_at: expiry.toISOString() } });
      return send(res, 200, { ok: true, message: `Access extended until ${expiry.toLocaleDateString("en-NG")}.` });
    }
    return send(res, 400, { error: "Unknown admin action." });
  } catch (e) { return send(res, e.status || 500, { error: e.message || "Admin action failed." }); }
};
