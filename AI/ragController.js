const { answerQuestion } = require('./ragService');
const { validateGenerateBody } = require('../backend/utils/validators');

// POST /api/rag/ask   body: { question }
async function ask(req, res) {
  const { prompt: question } = validateGenerateBody({ prompt: req.body?.question });
  res.json({ success: true, data: await answerQuestion(question) });
}

module.exports = { ask };
