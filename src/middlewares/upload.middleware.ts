// Tác dụng: Multer memory storage cho `jdFile`/`cvFile` (PDF/DOCX, `verifyDocumentSignature` kiểm magic
//   bytes) và `audioUploadSingle` cho ghi âm (P4-21, lọc mimetype; magic bytes kiểm ở TranscriptionService).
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

// Đuôi + mimetype do client tự khai nên làm giả được (đổi "anh.jpg" thành "anh.pdf"). Sau khi multer nhận
// xong file, đối chiếu chữ ký đầu file: PDF có "%PDF-" trong 1024 byte đầu (đặc tả cho phép rác phía trước),
// DOCX là gói zip bắt đầu bằng "PK\x03\x04". Sai thì trả 415 ngay, không mở worker parse.
const PDF_MAGIC = Buffer.from('%PDF-');
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

export function hasDocumentSignature(buffer: Buffer, mimetype: string): boolean {
  if (mimetype === 'application/pdf') return buffer.subarray(0, 1024).includes(PDF_MAGIC);
  if (mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return buffer.subarray(0, 4).equals(ZIP_MAGIC);
  }
  return false;
}

export const verifyDocumentSignature: RequestHandler = (req, _res, next) => {
  const file = req.file;
  if (!file) return next();
  if (hasDocumentSignature(file.buffer, file.mimetype)) return next();
  file.buffer.fill(0);
  req.file = undefined;
  next(
    new AppError(
      'Nội dung file không phải PDF/DOCX thật (có thể file đã bị đổi đuôi). Hãy tải lại file gốc.',
      415,
      'FILE_SIGNATURE_MISMATCH'
    )
  );
};
