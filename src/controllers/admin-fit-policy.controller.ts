// Tác dụng: Nhận request API admin bộ trọng số Fit: xem, tạo, sửa, công bố (publish) phiên bản mới.
import { Request, Response } from 'express';
import { injectable, inject } from 'tsyringe';
import { IFitPolicyRepository } from '../repositories/interfaces/IFitPolicyRepository';
import { IFitPolicy } from '../models/fit-policy.model';
import { AppError } from '../utils/AppError';
import { catchAsync } from '../utils/catch-async';

@injectable()
export class FitPolicyAdminController {
  constructor(@inject('IFitPolicyRepository') private readonly fitPolicyRepository: IFitPolicyRepository) {}

  list = catchAsync(async (_req: Request, res: Response) => {
    const policies = await this.fitPolicyRepository.find({}, { sort: { version: -1 } });
    res.status(200).json({ success: true, message: 'Danh sách FitPolicy', data: policies });
  });

  getById = catchAsync(async (req: Request, res: Response) => {
    const policy = await this.fitPolicyRepository.findById(req.params.id as string);
    if (!policy) throw new AppError('Không tìm thấy FitPolicy', 404, 'FIT_POLICY_NOT_FOUND');
    res.status(200).json({ success: true, message: 'Chi tiết FitPolicy', data: policy });
  });

  createDraft = catchAsync(async (req: Request, res: Response) => {
    const latest = await this.fitPolicyRepository.find({}, { sort: { version: -1 }, limit: 1 });
    const base = latest[0];
    if (!base) throw new AppError('Chưa có FitPolicy nào để sao chép', 409, 'FIT_POLICY_EMPTY');

    const nextVersion = base.version + 1;
    const draft = await this.fitPolicyRepository.create({
      version: nextVersion,
      status: 'DRAFT',
      groupWeights: base.groupWeights,
      necessityDefaultWeight: base.necessityDefaultWeight,
      matchStrength: base.matchStrength,
      recencyFactor: base.recencyFactor,
      evidenceFactor: base.evidenceFactor,
      seniorityFactor: base.seniorityFactor,
      bands: base.bands,
      blockerWeightThreshold: base.blockerWeightThreshold,
      // FITJ-5: trước đây plusBonusMax không được chép (bản nháp luôn về mặc định 5). Policy cũ chưa có các trường
      // FITJ-5 thì để trống, schema điền mặc định = cách chấm cũ.
      plusBonusMax: base.plusBonusMax,
      ...(base.mustWeakestWeight !== undefined ? { mustWeakestWeight: base.mustWeakestWeight } : {}),
      ...(base.blockerMode ? { blockerMode: base.blockerMode } : {}),
      ...(base.judgeLevelMatch?.DU !== undefined ? { judgeLevelMatch: { ...base.judgeLevelMatch } } : {}),
      enabledCvRules: [...base.enabledCvRules],
      createdBy: req.user!._id,
      publishedAt: null,
    } as Partial<IFitPolicy>);

    res.status(201).json({ success: true, message: `Đã tạo FitPolicy v${nextVersion} (DRAFT)`, data: draft });
  });

  update = catchAsync(async (req: Request, res: Response) => {
    const policy = await this.fitPolicyRepository.findById(req.params.id as string);
    if (!policy) throw new AppError('Không tìm thấy FitPolicy', 404, 'FIT_POLICY_NOT_FOUND');
    if (policy.status !== 'DRAFT') {
      throw new AppError('Chỉ có thể sửa FitPolicy ở trạng thái DRAFT — hãy tạo bản DRAFT mới', 409, 'FIT_POLICY_NOT_DRAFT');
    }

    const updated = await this.fitPolicyRepository.update(req.params.id as string, req.body as Partial<IFitPolicy>);
    res.status(200).json({ success: true, message: 'Đã lưu FitPolicy (DRAFT)', data: updated });
  });

  publish = catchAsync(async (req: Request, res: Response) => {
    const policy = await this.fitPolicyRepository.findById(req.params.id as string);
    if (!policy) throw new AppError('Không tìm thấy FitPolicy', 404, 'FIT_POLICY_NOT_FOUND');

    if (policy.status === 'PUBLISHED') {
      res.status(200).json({ success: true, message: 'FitPolicy đã ở trạng thái PUBLISHED', data: policy });
      return;
    }

    const currentPublished = await this.fitPolicyRepository.findOne({ status: 'PUBLISHED' });
    if (currentPublished) {
      await this.fitPolicyRepository.update((currentPublished._id as { toString(): string }).toString(), {
        status: 'ARCHIVED',
      } as Partial<IFitPolicy>);
    }

    const updated = await this.fitPolicyRepository.update(req.params.id as string, {
      status: 'PUBLISHED',
      publishedAt: new Date(),
    } as Partial<IFitPolicy>);

    res.status(200).json({ success: true, message: `Đã publish FitPolicy v${policy.version}`, data: updated });
  });
}
