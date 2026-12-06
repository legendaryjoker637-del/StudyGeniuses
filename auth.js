const { send, body, db, passwordHash, verifyPassword, readSession, setSession, clearSession, env } = require("../lib/server");

module.exports = async (req, res) => {
  try {
    const action = req.query.action || "me";
    if (req.method === "GET" && action === "me") {
      const s = readSession(req);
      if (!s) return send(res, 200, { user: null });
      if (s.role === "admin") return send(res, 200, { user: { role: "admin", username: "administrator" } });
      const rows = await db(`students?id=eq.${encodeURIComponent(s.sub)}&select=id,username,full_name,faculty,department,course,level,session,is_free,subscription_expires_at`);
      return send(res, 200, { user: rows?.[0] || null });
    }
    if (req.method === "POST" && action === "logout") {
      clearSession(res); return send(res, 200, { ok: true });
    }
    if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });
    const data = await body(req);

    if (action === "register") {
      const required = ["username","full_name","faculty","department","course","level","admission_number","password"];
      for (const key of required) if (!String(data[key] || "").trim()) return send(res, 400, { error: `Please complete ${key.replaceAll("_"," ")}.` });
      if (data.session !== "2026/2027") return send(res, 400, { error: "Registration is currently for the 2026/2027 academic session only." });
      if (String(data.password).length < 8) return send(res, 400, { error: "Choose a password with at least 8 characters." });
      const username = String(data.username).trim().toLowerCase();
      const admission = String(data.admission_number).trim();
      const existing = await db(`students?or=(username.eq.${encodeURIComponent(username)},admission_number.eq.${encodeURIComponent(admission)})&select=id`);
      if (existing?.length) return send(res, 409, { error: "That username or admission number is already registered." });
      const department = String(data.department).trim();
      const isFree = /medicine\s*(and|&)\s*surgery/i.test(department);
      const pass = await passwordHash(String(data.password));
      const created = await db("students", { method: "POST", data: [{
        username, full_name: String(data.full_name).trim(), faculty: String(data.faculty).trim(),
        department, course: String(data.course).trim(), level: String(data.level).trim(),
        admission_number: admission, session: "2026/2027", password_hash: pass, is_free: isFree
      }]});
      const student = created?.[0];
      if (!student) return send(res, 500, { error: "Registration could not be completed." });
      setSession(res, { sub: student.id, role: "student" });
      return send(res, 201, { ok: true, free: isFree, message: isFree ? "Welcome! Your Medicine & Surgery free access is active." : "Account created. Choose a plan and redeem an access code after payment verification." });
    }

    if (action === "login") {
      const username = String(data.username || "").trim().toLowerCase();
      const admission = String(data.admission_number || "").trim();
      const password = String(data.password || "");
      if (username === "administrator" && admission === "1234") {
        const adminPassword = process.env.ADMIN_PASSWORD;
        if (!adminPassword) return send(res, 503, { error: "Admin password is not configured yet. Set ADMIN_PASSWORD in Vercel." });
        if (password !== adminPassword) return send(res, 401, { error: "Incorrect administrator password." });
        setSession(res, { sub: "administrator", role: "admin" });
        return send(res, 200, { ok: true, role: "admin" });
      }
      const rows = await db(`students?username=eq.${encodeURIComponent(username)}&select=id,username,password_hash`);
      const student = rows?.[0];
      if (!student || !(await verifyPassword(password, student.password_hash))) return send(res, 401, { error: "Incorrect username or password." });
      setSession(res, { sub: student.id, role: "student" });
      return send(res, 200, { ok: true, role: "student" });
    }
    return send(res, 404, { error: "Unknown action." });
  } catch (e) { return send(res, e.status || 500, { error: e.message || "Something went wrong." }); }
};
