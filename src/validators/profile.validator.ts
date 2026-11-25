// Tác dụng: Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API hồ sơ cá nhân. Sai thì trả
//   lỗi 400.
import { z } from 'zod';

export const PROFILE_LEVELS = [
  'FRESHER',
  'JUNIOR',
  'MIDDLE',
  'SENIOR',
  'LEAD',
  'MANAGER',
] as const;

const httpUrl = z
  .string()
  .trim()
  .max(2048, 'URL không được vượt quá 2048 ký tự')
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL phải là đường dẫn tuyệt đối bắt đầu bằng http:// hoặc https://');

const clearableUrl = z.union([httpUrl, z.literal('').transform(() => null), z.null()]);
const clearableLevel = z.union([
  z.enum(PROFILE_LEVELS),
  z.literal('').transform(() => null),
  z.null(),
]);

export const updateProfileBodySchema = z
  .object({
    fullName: z.string().trim().min(2, 'Họ và tên phải có ít nhất 2 ký tự').max(100, 'Họ và tên không được vượt quá 100 ký tự').optional(),
    avatarUrl: clearableUrl.optional(),
    currentLevel: clearableLevel.optional(),
    githubUrl: clearableUrl.optional(),
    linkedinUrl: clearableUrl.optional(),
    bio: z.union([
      z.literal('').transform(() => null),
      z.null(),
      z.string().trim().min(1).max(500, 'Giới thiệu không được vượt quá 500 ký tự'),
    ]).optional(),
  })
  .strict()
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Dữ liệu cập nhật không được để trống',
  });

export const updateProfileSchema = z.object({ body: updateProfileBodySchema });
export type UpdateProfileInput = z.infer<typeof updateProfileBodySchema>;

export const cvConsentBodySchema = z.object({ granted: z.boolean() }).strict();
export const cvConsentSchema = z.object({ body: cvConsentBodySchema });

// M3: xoa tai khoan. Tai khoan co mat khau -> password; tai khoan chi Google -> confirmation ("XOA TAI KHOAN").
// Service quyet dinh truong nao bat buoc (biet tai khoan co mat khau hay khong), o day chi gioi han do dai.
export const deleteAccountBodySchema = z
  .object({
    password: z.string().max(128).optional(),
    confirmation: z.string().trim().max(40).optional(),
  })
  .strict();
export const deleteAccountSchema = z.object({ body: deleteAccountBodySchema });
