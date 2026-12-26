import type { User } from '../types/auth.ts';

export const INITIAL_USERS: User[] = [
  {
    id: 'u_admin',
    username: 'admin',
    name: 'Quản Trị Viên (Admin Tổng)',
    email: 'admin@onthitotnghiep.edu.vn',
    role: 'admin',
    password: 'admin',
    school: 'Sở Giáo dục & Đào tạo',
    createdAt: '2026-01-01T08:00:00.000Z',
    status: 'active',
  },
  {
    id: 'u_gv_tinhoc',
    username: 'gv_tinhoc',
    name: 'Thầy Nguyễn Văn An (GV Tin học)',
    email: 'an.nguyen@thpt.edu.vn',
    role: 'teacher',
    password: '123',
    subjectId: 'tinhoc',
    school: 'THPT Chuyên Hà Nội - Amsterdam',
    createdAt: '2026-01-10T08:00:00.000Z',
    status: 'active',
  },
  {
    id: 'u_gv_toan',
    username: 'gv_toan',
    name: 'Cô Trần Thị Bích (GV Toán)',
    email: 'bich.tran@thpt.edu.vn',
    role: 'teacher',
    password: '123',
    subjectId: 'toan',
    school: 'THPT Chu Văn An',
    createdAt: '2026-01-15T08:00:00.000Z',
    status: 'active',
  },
  {
    id: 'u_hocsinh',
    username: 'hocsinh',
    name: 'Học Sinh (Ôn tập)',
    email: 'hocsinh@onthitotnghiep.edu.vn',
    role: 'student',
    password: '123',
    school: 'THPT Tịnh Biên',
    createdAt: '2026-01-20T08:00:00.000Z',
    status: 'active',
  },
];

/**
 * Chuẩn hóa chuỗi đăng nhập người dùng nhập (xóa khoảng trắng thừa, bỏ ký tự @ ở đầu nếu không phải email)
 */
export function normalizeLoginIdentifier(raw: string): string {
  let clean = String(raw || '').trim().toLowerCase();
  // Nếu người dùng copy "@gv_tinhoc" dán vào ô đăng nhập thì bỏ dấu @ ở đầu
  if (clean.startsWith('@')) {
    clean = clean.slice(1).trim();
  }
  return clean;
}

/**
 * Chuẩn hóa tên đăng nhập khi tạo tài khoản mới (bỏ dấu tiếng Việt, chuyển chữ thường, bỏ khoảng trắng)
 */
export function sanitizeUsernameInput(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '');
}
