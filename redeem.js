const { send, body, db, requireStudent, codeHash } = require("../lib/server");

module.exports = async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });
  try {
    const student = await requireStudent(req, res);
    if (!student) return;
    if (student.is_free) return send(res, 200, { ok: true, message: "Your free access is already active." });
    const { code } = await body(req);
    if (!code) return send(res, 400, { error: "Enter your access code." });
    const hash = codeHash(code);
    const rows = await db(`access_codes?code_hash=eq.${hash}&redeemed_at=is.null&select=id,plan,duration_days,issued_to`);
    const item = rows?.[0];
    if (!item) return send(res, 400, { error: "This code is invalid or has already been used." });
    if (item.issued_to && item.issued_to !== student.id) return send(res, 403, { error: "This code was issued to another student. Please contact the administrator." });
    const now = new Date();
    const currentExpiry = student.subscription_expires_at && new Date(student.subscription_expires_at) > now ? new Date(student.subscription_expires_at) : now;
    const expiry = new Date(currentExpiry.getTime() + Number(item.duration_days) * 86400000);
    const changed = await db(`access_codes?id=eq.${item.id}&redeemed_at=is.null`, {
      method: "PATCH", data: { redeemed_at: now.toISOString(), redeemed_by: student.id }
    });
    if (!changed?.length) return send(res, 409, { error: "That code has just been used. Please contact the administrator." });
    await db(`students?id=eq.${student.id}`, { method: "PATCH", data: { subscription_expires_at: expiry.toISOString() } });
    return send(res, 200, { ok: true, message: `Access activated until ${expiry.toLocaleDateString("en-NG")}.`, expires_at: expiry.toISOString() });
  } catch (e) { return send(res, e.status || 500, { error: e.message || "Could not redeem code." }); }
};
