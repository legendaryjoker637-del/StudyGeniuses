const { send, body, db, requireStudent, isActive } = require("../lib/server");

module.exports = async (req, res) => {
  try {
    const student = await requireStudent(req, res);
    if (!student) return;
    if (!isActive(student)) return send(res, 403, { error: "Activate your subscription to take tests." });
    if (req.method === "GET") {
      const count = Math.min(50, Math.max(5, Number(req.query.count || 10)));
      const rows = await db(`quiz_questions?department=eq.${encodeURIComponent(student.department)}&active=eq.true&select=id,question,options,explanation&limit=200`);
      if (!rows?.length) return send(res, 200, { questions: [], message: "No questions have been added for your department yet. Ask your administrator to add some." });
      const shuffled = rows.sort(() => Math.random() - 0.5).slice(0, count);
      return send(res, 200, { questions: shuffled });
    }
    if (req.method === "POST") {
      const data = await body(req);
      const answers = data.answers || {};
      const ids = Object.keys(answers);
      if (!ids.length || ids.length > 50) return send(res, 400, { error: "Submit your answers first." });
      const filter = ids.map(x => `"${String(x).replaceAll('"','')}"`).join(",");
      const rows = await db(`quiz_questions?id=in.(${filter})&department=eq.${encodeURIComponent(student.department)}&select=id,correct_index,explanation`);
      let score = 0;
      const review = rows.map(q => {
        const rawAnswer = answers[q.id];
        const correct = rawAnswer !== null && rawAnswer !== undefined && rawAnswer !== "" && Number(rawAnswer) === Number(q.correct_index);
        if (correct) score++;
        return { id: q.id, correct, correct_index: q.correct_index, explanation: q.explanation || "" };
      });
      await db("quiz_attempts", { method: "POST", data: [{
        student_id: student.id, department: student.department, score, total: rows.length,
        quiz_type: String(data.quiz_type || "practice").slice(0, 20)
      }]});
      return send(res, 200, { score, total: rows.length, review });
    }
    return send(res, 405, { error: "Method not allowed." });
  } catch (e) { return send(res, e.status || 500, { error: e.message || "Quiz request failed." }); }
};
