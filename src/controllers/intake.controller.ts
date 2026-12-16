// Tác dụng: Upload JD/CV → DocumentExtractionService; list/patch/delete profile (patch ghi
//   `editHash` mới để tránh cache Fit cũ, giữ `sourceHash` cho cache bóc tách; delete cascade FitAssessment).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: routes/intake.route.ts (sau authenticate → authorize → intakeQuota → upload → verifyDocumentSignature → validate).
 * createCandidateProfile / createJobRequirementProfile:
 *   1. (CV) bắt buộc user đã đồng ý xử lý CV (cvConsentAt), không thì 403.
 *   2. Có file → FileParserFactory đọc chữ trong worker cô lập, xong thì xoá trắng buffer; không có file → dùng body.text.
 *   3. Giao cho DocumentExtractionService.extract*() rồi trả 201.
 * → Đọc tiếp: services/intake/DocumentExtractionService.ts. Mục 3.4 trong tài liệu.
 */
import { Request, Response } from 'express';
import { injectable, inject } from 'tsyringe';
import { createHash } from 'node:crypto';
import { DocumentExtractionService, SourceFormat } from '../services/intake/DocumentExtractionService';
import { ICandidateProfileRepository } from '../repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../repositories/interfaces/IJobRequirementProfileRepository';
import { IFitAssessmentRepository } from '../repositories/interfaces/IFitAssessmentRepository';
import { FileParserFactory } from '../utils/parsers/FileParserFactory';
import { AppError } from '../utils/AppError';
import { catchAsync } from '../utils/catch-async';

function sourceFormatForMimeType(mimeType: string): Extract<SourceFormat, 'PDF' | 'DOCX'> {
  return mimeType === 'application/pdf' ? 'PDF' : 'DOCX';
}

async function resolveRawText(req: Request): Promise<{ text: string; sourceFormat: SourceFormat }> {
  if (req.file) {
    try {
      const text = await FileParserFactory.getParser(req.file.mimetype).parse(req.file.buffer);
      return { text, sourceFormat: sourceFormatForMimeType(req.file.mimetype) };
    } finally {
      req.file.buffer.fill(0);
      req.file = undefined;
    }
  }
  if (req.body.text) {
    return { text: req.body.text, sourceFormat: 'PASTED' };
  }
  throw new AppError('Cần cung cấp file hoặc nội dung văn bản', 400, 'INTAKE_INPUT_REQUIRED');
}

/**
 * Khoá bộ đệm Fit lấy `editHash ?? sourceHash` (FitAssessmentService), nên sửa hồ sơ (bước xác nhận
 * JD/CV) phải sinh `editHash` mới, không thì tính lại Fit sẽ trúng bản cũ trước khi sửa.
 * P6-14: trước đây hàm này ghi đè `sourceHash` (kèm Date.now()), làm bộ đệm bóc tách theo `sourceHash`
 * không bao giờ trúng nữa: tải lại đúng tài liệu cũ vẫn gọi AI. Nay `sourceHash` giữ mã băm chữ gốc.
 * Nối chuỗi từ mã trước nên mỗi lần sửa ra mã khác, cùng chuỗi sửa thì ra cùng mã (không dùng giờ).
 */
function deriveEditHash(profile: { sourceHash: string; editHash?: string | null }, patch: unknown): string {
  return createHash('sha256')
    .update(`${profile.editHash ?? profile.sourceHash}:edited:${JSON.stringify(patch)}`)
    .digest('hex');
}

@injectable()
export class IntakeController {
  constructor(
    @inject(DocumentExtractionService) private readonly documentExtractionService: DocumentExtractionService,
    @inject('ICandidateProfileRepository') private readonly candidateProfileRepository: ICandidateProfileRepository,
    @inject('IJobRequirementProfileRepository')
    private readonly jobRequirementProfileRepository: IJobRequirementProfileRepository,
    @inject('IFitAssessmentRepository') private readonly fitAssessmentRepository: IFitAssessmentRepository
  ) {}

  createJobRequirementProfile = catchAsync(async (req: Request, res: Response) => {
    const { text, sourceFormat } = await resolveRawText(req);
    const userId = req.user!._id.toString();
    const label = req.body.label || 'JD';

    const profile = await this.documentExtractionService.extractJobRequirementProfile({
      userId,
      label,
      rawText: text,
      sourceFormat,
    });

    res.status(201).json({ success: true, message: 'Trích xuất JD thành công', data: profile });
  });

  createCandidateProfile = catchAsync(async (req: Request, res: Response) => {
    const user = req.user!;
    if (!user.cvConsentAt) {
      throw new AppError('Cần đồng ý xử lý dữ liệu CV trước khi tải lên', 403, 'CV_CONSENT_REQUIRED');
    }

    const { text, sourceFormat } = await resolveRawText(req);
    const userId = user._id.toString();
    const label = req.body.label || 'CV';

    const profile = await this.documentExtractionService.extractCandidateProfile({
      userId,
      label,
      rawText: text,
      sourceFormat,
    });
    await profile.populate('skills.skillId', 'name');

    res.status(201).json({ success: true, message: 'Trích xuất CV thành công', data: profile });
  });

  listCandidateProfiles = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const profiles = await this.candidateProfileRepository.findActiveForUser(userId);
    res.status(200).json({ success: true, message: 'Danh sách hồ sơ CV', data: profiles });
  });

  listJobProfiles = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const profiles = await this.jobRequirementProfileRepository.findActiveForUser(userId);
    res.status(200).json({ success: true, message: 'Danh sách yêu cầu công việc', data: profiles });
  });

  updateJobRequirementProfile = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const profile = await this.jobRequirementProfileRepository.findOne({ _id: req.params.id, userId });
    if (!profile) throw new AppError('Không tìm thấy yêu cầu công việc', 404, 'JOB_PROFILE_NOT_FOUND');

    const patch = req.body as Record<string, unknown>;
    const updated = await this.jobRequirementProfileRepository.update(req.params.id as string, {
      ...patch,
      editHash: deriveEditHash(profile, patch),
    } as never);

    res.status(200).json({ success: true, message: 'Đã lưu chỉnh sửa yêu cầu công việc', data: updated });
  });

  updateCandidateProfile = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const profile = await this.candidateProfileRepository.findOne({ _id: req.params.id, userId });
    if (!profile) throw new AppError('Không tìm thấy hồ sơ CV', 404, 'CANDIDATE_PROFILE_NOT_FOUND');

    const patch = req.body as Record<string, unknown>;
    const updated = await this.candidateProfileRepository.update(req.params.id as string, {
      ...patch,
      editHash: deriveEditHash(profile, patch),
    } as never);
    if (updated) await updated.populate('skills.skillId', 'name');

    res.status(200).json({ success: true, message: 'Đã lưu chỉnh sửa hồ sơ CV', data: updated });
  });

  deleteCandidateProfile = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const profile = await this.candidateProfileRepository.findOne({ _id: req.params.id, userId });
    if (!profile) throw new AppError('Không tìm thấy hồ sơ CV', 404, 'CANDIDATE_PROFILE_NOT_FOUND');
    await Promise.all([
      this.candidateProfileRepository.deleteById(req.params.id as string),
      this.fitAssessmentRepository.deleteByCandidateProfileId(req.params.id as string),
    ]);
    res.status(200).json({ success: true, message: 'Đã xóa hồ sơ CV', data: null });
  });

  deleteJobProfile = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const profile = await this.jobRequirementProfileRepository.findOne({ _id: req.params.id, userId });
    if (!profile) throw new AppError('Không tìm thấy yêu cầu công việc', 404, 'JOB_PROFILE_NOT_FOUND');
    await Promise.all([
      this.jobRequirementProfileRepository.deleteById(req.params.id as string),
      this.fitAssessmentRepository.deleteByJobProfileId(req.params.id as string),
    ]);
    res.status(200).json({ success: true, message: 'Đã xóa yêu cầu công việc', data: null });
  });
}
