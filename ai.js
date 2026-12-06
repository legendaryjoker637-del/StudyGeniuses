const { send, body, env, requireStudent, isActive } = require("../lib/server");

module.exports = async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });
  try {
    const student = await requireStudent(req, res);
    if (!student) return;
    if (!isActive(student)) return send(res, 403, { error: "Your subscription is not active. Visit the payment page to activate access." });
    const data = await body(req);
    const prompt = String(data.prompt || "").trim();
    if (!prompt || prompt.length > 7000) return send(res, 400, { error: "Enter a question (maximum 7,000 characters)." });
    const mode = String(data.mode || "tutor");
    const modeInstructions = {
      tutor: "Teach the student patiently like a child. Start with a simple explanation, define difficult words, use a relatable example, then give a short recap.",
      summary: "Create clear study notes with a short overview, headings, key definitions, keywords to cram, memory tips, and 5 likely exam questions.",
      lesson: "Teach this topic intensively in small steps. Include worked examples, common mistakes, a recap, and 5 practice questions with answers at the end.",
      quiz: "Create 10 multiple-choice practice questions with four options each, then provide an answer key and brief explanations after the questions."
    };
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${env("GROQ_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
        temperature: 0.6,
        max_tokens: 1800,
        messages: [
          { role: "system", content: `You are StudyGenius AI, a friendly university study tutor for Federal University Gusau students. The student's programme is ${student.department}, level ${student.level}. ${modeInstructions[mode] || modeInstructions.tutor} Be accurate, supportive, and use plain English. If unsure, say so rather than inventing facts.` },
          { role: "user", content: prompt }
        ]
      })
    });
    const result = await response.json();
    if (!response.ok) return send(res, response.status, { error: result?.error?.message || "The AI service is busy. Please try again shortly." });
    return send(res, 200, { answer: result.choices?.[0]?.message?.content || "I couldn't create an answer. Please try again." });
  } catch (e) { return send(res, e.status || 500, { error: e.message || "AI request failed." }); }
};
