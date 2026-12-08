// Tác dụng: Schema zod kiểm tra form đăng nhập, đăng ký, đổi mật khẩu (email, độ mạnh mật khẩu). Message là KEY
//   từ điển (`validation.*`, F-13); nơi hiển thị dịch bằng `tKey()`.
import { z } from 'zod';

const utf8Max72 = (value: string) => new TextEncoder().encode(value).length <= 72;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('validation.emailInvalid')
  .max(255, 'validation.emailTooLong');

export const passwordSchema = z
  .string()
  .min(8, 'validation.passwordMin')
  .refine(utf8Max72, 'validation.passwordMaxBytes');

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, 'validation.passwordRequired')
    .refine(utf8Max72, 'validation.passwordMaxBytes'),
});

export const registerSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'validation.passwordRetype'),
    fullName: z
      .string()
      .trim()
      .min(2, 'validation.fullNameMin')
      .max(100, 'validation.fullNameMax'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'validation.passwordRetypeMismatch',
    path: ['confirmPassword'],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    email: emailSchema,
    otp: z
      .string()
      .trim()
      .length(6, 'validation.otpLength')
      .regex(/^\d{6}$/, 'validation.otpDigits'),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'validation.passwordConfirmRequired'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'validation.passwordConfirmMismatch',
    path: ['confirmPassword'],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(8, 'validation.currentPasswordMin')
      .refine(utf8Max72, 'validation.passwordMaxBytes'),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'validation.passwordConfirmRequired'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'validation.passwordConfirmMismatch',
    path: ['confirmPassword'],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'validation.passwordReused',
    path: ['newPassword'],
  });

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const PROFILE_LEVELS = [
  'FRESHER',
  'JUNIOR',
  'MIDDLE',
  'SENIOR',
  'LEAD',
  'MANAGER',
] as const;

export const PROFILE_LEVEL_OPTIONS = [
  { value: 'FRESHER', label: 'Fresher / Intern' },
  { value: 'JUNIOR', label: 'Junior' },
  { value: 'MIDDLE', label: 'Middle' },
  { value: 'SENIOR', label: 'Senior' },
  { value: 'LEAD', label: 'Lead' },
  { value: 'MANAGER', label: 'Manager / Director' },
] as const;

const httpUrlSchema = z
  .string()
  .trim()
  .max(2048, 'validation.urlTooLong')
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'validation.urlAbsolute');

const optionalProfileUrl = z.union([z.literal(''), httpUrlSchema]);

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'validation.fullNameMin').max(100, 'validation.fullNameMax'),
  avatarUrl: optionalProfileUrl,
  currentLevel: z.union([z.literal(''), z.enum(PROFILE_LEVELS)]),
  githubUrl: optionalProfileUrl,
  linkedinUrl: optionalProfileUrl,
  bio: z.string().trim().max(500, 'validation.bioMax').optional().or(z.literal('')),
});

export type ProfileFormData = z.infer<typeof profileSchema>;
