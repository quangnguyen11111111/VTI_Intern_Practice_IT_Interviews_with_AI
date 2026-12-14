// Tác dụng: Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho các API quản trị
//   (/admin/users, ...). Sai thì trả lỗi 400.
import { z } from 'zod';
import { emptyQuerySchema, idParamsSchema } from './common.validator';

const adminUserQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z.string().trim().min(1).max(100).optional(),
    status: z.enum(['ACTIVE', 'LOCKED']).optional(),
  })
  .strict();

const dateRangeQuerySchema = z
  .object({
    from: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), 'from phải là ngày hợp lệ'),
    to: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), 'to phải là ngày hợp lệ'),
  })
  .strict()
  .refine((range) => new Date(range.from) < new Date(range.to), {
    message: 'from phải sớm hơn to',
    path: ['from'],
  });

export const adminUserListSchema = z.object({ query: adminUserQuerySchema });
export const adminUserActionSchema = z.object({ params: idParamsSchema, query: emptyQuerySchema });
export const adminMetricsSchema = z.object({ query: dateRangeQuerySchema });
export const adminProjectMapSchema = z.object({ query: emptyQuerySchema });
// AVATAR-1: các API bật/tắt máy GPU không nhận tham số nào (chỉ có một máy cố định)
export const adminAvatarServerSchema = z.object({ body: z.object({}).strict().optional(), query: emptyQuerySchema });
