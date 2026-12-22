const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const multer = require('multer');
const AppError = require('./AppError');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const ALLOWED_TYPES = ['.pdf', '.docx', '.txt'];
const MAX_SIZE_MB = 10;

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const getExtension = (file) => path.extname(file.originalname).toLowerCase();

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, `${randomUUID()}${getExtension(file)}`),
  }),
  defParamCharset: 'utf8', // keep non-English file names readable
  limits: { fileSize: MAX_SIZE_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_TYPES.includes(getExtension(file))) return cb(null, true);
    cb(new AppError('Only PDF, DOCX and TXT files are supported.', 400, 'INVALID_FILE_TYPE'));
  },
}).single('file');

function uploadFile(req, res, next) {
  upload(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? `File is too large. The limit is ${MAX_SIZE_MB} MB.` : err.message;
      return next(new AppError(message, 400, 'UPLOAD_FAILED'));
    }
    next(err);
  });
}

module.exports = { uploadFile, UPLOAD_DIR };
