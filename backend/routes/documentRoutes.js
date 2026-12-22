const express = require('express');
const controller = require('../controllers/documentController');
const { uploadFile } = require('../utils/upload');

const router = express.Router();

router.use(controller.checkDb);
router.post('/', uploadFile, controller.uploadDocument);
router.get('/', controller.getDocuments);
router.get('/:id/file', controller.viewDocument);

module.exports = router;
