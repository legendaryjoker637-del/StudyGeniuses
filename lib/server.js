const crypto = require("node:crypto");

function send(res, status, data) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.end(JSON.stringify(data));
}
function body(req) {
  if (req.body && typeof req.body === "object") return Promise.resolve(req.body);
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => raw += chunk);
    req.on("end", () => { try { resolve(JSON.parse(raw || "{}")); } catch { resolve({}); } });
  });
}
function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing server environment variable: ${name}`);
  return value;
}
async function db(path, options = {}) {
  const base = env("SUPABASE_URL").replace(/\/$/, "");
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  const response = await fetch(`${base}/rest/v1/${path}`, {
    method: options.method || "GET",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: options.prefer || "return=representation",
      ...(options.headers || {})
    },
    body: options.data === undefined ? undefined : JSON.stringify(options.data)
  });
  const text = await response.text();
  let result = null;
  try { result = text ? JSON.parse(text) : null; } catch { result = text; }
  if (!response.ok) {
    const error = new Error(result?.message || result?.hint || "Database request failed");
    error.status = response.status;
    throw error;
  }
  return result;
}
function passwordHash(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString("hex");
    crypto.scrypt(password, salt, 64, (err, key) => {
      if (err) return reject(err);
      resolve(`${salt}:${key.toString("hex")}`);
    });
  });
}
function verifyPassword(password, stored) {
  return new Promise((resolve) => {
    const [salt, hash] = String(stored || "").split(":");
    if (!salt || !hash) return resolve(false);
    crypto.scrypt(password, salt, 64, (err, key) => {
      if (err) return resolve(false);
      const a = Buffer.from(hash, "hex"), b = Buffer.from(key.toString("hex"), "hex");
      resolve(a.length === b.length && crypto.timingSafeEqual(a, b));
    });
  });
}
function sign(payload) {
  const secret = env("SESSION_SECRET");
  const data = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 * 14 })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(data).digest("base64url");
  return `${data}.${sig}`;
}
function readSession(req) {
  const cookies = (req.headers.cookie || "").split(";").map(x => x.trim());
  const token = cookies.find(x => x.startsWith("sg_session="))?.slice("sg_session=".length);
  if (!token) return null;
  const [data, signature] = token.split(".");
  if (!data || !signature) return null;
  try {
    const expected = crypto.createHmac("sha256", env("SESSION_SECRET")).update(data).digest();
    const actual = Buffer.from(signature, "base64url");
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
    const payload = JSON.parse(Buffer.from(data, "base64url").toString());
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch { return null; }
}
function setSession(res, payload) {
  const token = sign(payload);
  res.setHeader("Set-Cookie", `sg_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${60 * 60 * 24 * 14}`);
}
function clearSession(res) {
  res.setHeader("Set-Cookie", "sg_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0");
}
async function requireStudent(req, res) {
  const session = readSession(req);
  if (!session || session.role !== "student") { send(res, 401, { error: "Please log in as a student first." }); return null; }
  const rows = await db(`students?id=eq.${encodeURIComponent(session.sub)}&select=id,username,full_name,faculty,department,course,level,session,is_free,subscription_expires_at`);
  const student = rows?.[0];
  if (!student) { send(res, 401, { error: "Your account could not be found. Please log in again." }); return null; }
  return student;
}
function isActive(student) {
  return Boolean(student.is_free || (student.subscription_expires_at && new Date(student.subscription_expires_at).getTime() > Date.now()));
}
function codeHash(code) {
  return crypto.createHash("sha256").update(String(code).trim().toUpperCase()).digest("hex");
}
function makeCode() {
  const part = () => crypto.randomBytes(3).toString("hex").toUpperCase();
  return `SG-${part()}-${part()}`;
}
module.exports = { send, body, env, db, passwordHash, verifyPassword, sign, readSession, setSession, clearSession, requireStudent, isActive, codeHash, makeCode };
