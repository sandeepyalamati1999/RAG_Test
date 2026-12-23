const express = require('express');
const cors = require('cors');
const config = require('./config/env');
const { connectDB, isDbConnected } = require('./config/db');
const llmRoutes = require('./routes/llmRoutes');
const documentRoutes = require('./routes/documentRoutes');
const ragRoutes = require('./routes/ragRoutes');
const ollamaService = require('../AI/ollamaService');
const { notFound, errorHandler } = require('./utils/errorHandler');

const app = express();

app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: '1mb' }));

// Simple health check: is the API up, is MongoDB connected, is Ollama reachable?
app.get('/api/health', async (req, res) => {
  const ollama = await ollamaService.ping();
  res.json({
    success: true,
    data: {
      api: 'ok',
      database: isDbConnected() ? 'connected' : 'disconnected',
      ollama: ollama.reachable ? 'reachable' : 'unreachable',
      ollamaVersion: ollama.version,
      ollamaUrl: config.ollama.baseUrl,
    },
  });
});

app.use('/api/llm', llmRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/rag', ragRoutes);

app.use(notFound);
app.use(errorHandler);

// Start the HTTP server even if MongoDB is down; generation still works and logging resumes on reconnect.
connectDB();
app.listen(config.port, () => {
  console.log(`[server] Local LLM Playground API listening on http://localhost:${config.port}`);
  console.log(`[server] Using Ollama at ${config.ollama.baseUrl} (default model: ${config.ollama.defaultModel})`);
});

module.exports = app;
