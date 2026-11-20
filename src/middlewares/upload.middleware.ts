// Tác dụng: Multer memory storage cho `jdFile`/`cvFile` (PDF/DOCX) và `audioUploadSingle` cho ghi âm
//   (P4-21, lọc mimetype; magic bytes kiểm ở TranscriptionService).
import multer from 'multer';
import type { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';
import { extname } from 'node:path';
import { getEnv } from '../config/env';
import { normalizeAudioMime } from '../services/speech/audio-validation';

// P4-21: ghi am cau tra loi. Chi loc theo mimetype o day; magic bytes kiem tra trong TranscriptionService.
// Tao luc dung lan dau (khong doc env khi import module, de cac test chi import upload van chay duoc).
let audioMulter: multer.Multer | null = null;
export const audioUploadSingle = (field: string): RequestHandler => (req, res, next) => {
  audioMulter ??= multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: getEnv().STT_MAX_AUDIO_BYTES,
      files: 1,
      fields: 4,
      parts: 6,
      fieldSize: 256,
    },
    fileFilter: (_req, file, cb) => {
      if (normalizeAudioMime(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new AppError('Tệp ghi âm không hợp lệ', 415, 'UNSUPPORTED_AUDIO_TYPE'));
      }
    },
  });
  audioMulter.single(field)(req, res, next);
};

// Use memory storage so we don't save files to disk
const storage = multer.memoryStorage();

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
    files: 1,
    fields: 6,
    parts: 8,
    fieldSize: 4096,
  },
  fileFilter: (req, file, cb) => {
    const types: Record<string, string> = {
      '.pdf': 'application/pdf',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
    if (types[extname(file.originalname).toLowerCase()] === file.mimetype) {
      cb(null, true);
    } else {
      cb(new AppError('Only PDF and DOCX files are allowed.', 415, 'UNSUPPORTED_FILE_TYPE'));
    }
  },
});
