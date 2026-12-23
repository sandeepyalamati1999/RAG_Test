const express = require('express');
const controller = require('../../AI/ragController');

const router = express.Router();

router.post('/ask', controller.ask);

module.exports = router;
