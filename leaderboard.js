const { send, requireStudent, isActive, db } = require("../lib/server");
module.exports = async (req, res) => {
  if (req.method !== "GET") return send(res, 405, { error: "Method not allowed." });
  try {
    const student = await requireStudent(req, res);
    if (!student) return;
    if (!isActive(student)) return send(res, 403, { error: "Activate your subscription to view the leaderboard." });
    const rows = await db(`department_leaderboard?department=eq.${encodeURIComponent(student.department)}&select=full_name,department,total_points,tests_taken&order=total_points.desc&limit=50`);
    return send(res, 200, { department: student.department, leaderboard: rows || [] });
  } catch (e) { return send(res, e.status || 500, { error: e.message || "Could not load leaderboard." }); }
};
