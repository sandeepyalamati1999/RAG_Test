const express = require('express');
const controller = require('../controllers/llmController');

const router = express.Router();

router.post('/generate', controller.generate);
router.get('/models', controller.getModels);
router.get('/logs', controller.getLogs);
router.get('/logs/:id', controller.getLogById);
router.get('/usage', controller.getUsage);

module.exports = router;
