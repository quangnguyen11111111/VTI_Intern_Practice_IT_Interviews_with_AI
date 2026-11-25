// Tác dụng: Xem/sửa hồ sơ, đặt đồng ý xử lý CV (cv-consent), xoá tài khoản (M3).
import { Request, Response } from 'express';
import { getCurrentProfile, updateCurrentProfile, setCvConsent } from '../services/auth/ProfileService';
import { deleteAccount } from '../services/auth/account-deletion';
import { ApiResponse } from '../types/response.type';
import { SafeUser } from '../types/auth.type';

export const getProfileHandler = async (req: Request, res: Response): Promise<void> => {
  const profile = await getCurrentProfile(req.user!._id.toString());
  const response: ApiResponse<SafeUser> = { success: true, data: profile };
  res.status(200).json(response);
};

export const updateProfileHandler = async (req: Request, res: Response): Promise<void> => {
  const profile = await updateCurrentProfile(req.user!._id.toString(), req.body);
  const response: ApiResponse<SafeUser> = {
    success: true,
    message: 'Cập nhật hồ sơ thành công',
    data: profile,
  };
  res.status(200).json(response);
};

export const setCvConsentHandler = async (req: Request, res: Response): Promise<void> => {
  const profile = await setCvConsent(req.user!._id.toString(), req.body.granted);
  const response: ApiResponse<SafeUser> = {
    success: true,
    message: req.body.granted ? 'Đã ghi nhận đồng ý xử lý dữ liệu CV' : 'Đã thu hồi đồng ý xử lý dữ liệu CV',
    data: profile,
  };
  res.status(200).json(response);
};

// M3: xoa han tai khoan + moi du lieu gan voi tai khoan (xem services/auth/account-deletion.ts).
export const deleteAccountHandler = async (req: Request, res: Response): Promise<void> => {
  const deleted = await deleteAccount(req.user!._id.toString(), req.body);
  res.status(200).json({ success: true, message: 'Đã xoá tài khoản và toàn bộ dữ liệu liên quan', data: { deleted } });
};
