// Tác dụng: `enforceContentType`: từ chối body có Content-Type không cho phép (chỉ JSON, urlencoded,
//   multipart).
import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';

const bodyMethods = new Set(['POST', 'PUT', 'PATCH']);
const multipartRoutes: readonly RegExp[] = [
  /^\/api\/v1\/interviews\/generate-from-jd$/,
  /^\/api\/v1\/intake\/jd$/,
  /^\/api\/v1\/intake\/cv$/,
  // P4-21: ghi am cau tra loi.
  /^\/api\/v1\/interviews\/[0-9a-f]{24}\/transcribe$/i,
];

export const enforceContentType = (req: Request, _res: Response, next: NextFunction): void => {
  if (!bodyMethods.has(req.method)) {
    next();
    return;
  }

  const contentLength = Number(req.get('content-length') ?? '0');
  const hasBody = contentLength > 0 || Boolean(req.get('transfer-encoding'));
  if (!hasBody) {
    next();
    return;
  }

  const mediaType = req.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  const isJson = mediaType === 'application/json' || Boolean(mediaType?.endsWith('+json'));
  const isForm = mediaType === 'application/x-www-form-urlencoded';
  const isAllowedMultipart = mediaType === 'multipart/form-data' && multipartRoutes.some((route) => route.test(req.path));

  if (isJson || isForm || isAllowedMultipart) {
    next();
    return;
  }

  next(
    new AppError(
      'Content-Type không được hỗ trợ cho endpoint này',
      415,
      'UNSUPPORTED_MEDIA_TYPE'
    )
  );
};
