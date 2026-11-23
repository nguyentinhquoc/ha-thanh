import { z } from 'zod';

const password = z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự').max(100);
const fullName = z.string().trim().min(2, 'Nhập họ tên').max(100);
const role = z.enum(['ADMIN', 'RECEPTIONIST', 'EDITOR'], { message: 'Chọn vai trò' });
const checkbox = z.preprocess((value) => value === true || value === 'true' || value === 'on' || value === '1', z.boolean());

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email không hợp lệ'),
  password: z.string().min(1, 'Nhập mật khẩu'),
  next: z.string().optional(),
});
export type LoginDto = z.infer<typeof loginSchema>;

export const createUserSchema = z.object({
  email: z.string().trim().toLowerCase().max(191, 'Email tối đa 191 ký tự').email('Email không hợp lệ'),
  fullName,
  role,
  password,
});
export type CreateUserDto = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  fullName,
  role,
  isActive: checkbox,
  password: z
    .string()
    .optional()
    .transform((value) => value || undefined)
    .pipe(password.optional()),
});
export type UpdateUserDto = z.infer<typeof updateUserSchema>;

export const updateProfileSchema = z.object({
  fullName,
  telegramUserId: z
    .string()
    .trim()
    .regex(/^\d{0,20}$/, 'Telegram ID là dãy số (lấy bằng bot @userinfobot)')
    .optional()
    .transform((value) => value || null),
});
export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Nhập mật khẩu hiện tại'),
    newPassword: password,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Mật khẩu nhập lại không khớp',
    path: ['confirmPassword'],
  });
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
