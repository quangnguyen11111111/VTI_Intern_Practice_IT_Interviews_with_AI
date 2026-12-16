// Tác dụng: Chuỗi giao diện trang hồ sơ cá nhân /profile (F-13 đợt 3): thông tin cá nhân, đồng ý xử lý dữ liệu CV,
//   khối xoá tài khoản.
import type { DictionaryModule } from './module';

const vi = {
  'profile.title': 'Hồ sơ cá nhân',
  'profile.subtitle': 'Thông tin dùng để cá nhân hóa trải nghiệm phỏng vấn.',
  'profile.avatarAlt': 'Ảnh đại diện của {name}',
  'profile.avatarFallback': 'Ảnh đại diện mặc định {initials}',
  'profile.loggingOut': 'Đang đăng xuất…',
  'profile.logout': 'Đăng xuất',
  'profile.loading': 'Đang tải hồ sơ…',
  'profile.saved': 'Cập nhật hồ sơ thành công',
  'profile.email': 'Email',
  'profile.role': 'Vai trò',
  'profile.fullName': 'Họ và tên',
  'profile.currentLevel': 'Trình độ hiện tại',
  'profile.levelNotSet': 'Chưa chọn',
  'profile.avatarUrl': 'Ảnh đại diện (URL)',
  'profile.githubUrl': 'GitHub URL',
  'profile.linkedinUrl': 'LinkedIn URL',
  'profile.bio': 'Giới thiệu bản thân',
  'profile.bioPlaceholder': 'Ví dụ: 3 năm kinh nghiệm backend, đam mê kiến trúc microservices…',
  'profile.bioHint': 'Tối đa 500 ký tự. Hiển thị trong hồ sơ phỏng vấn của bạn.',
  'profile.changePassword': 'Đổi mật khẩu',
  'profile.saving': 'Đang lưu…',
  'profile.save': 'Lưu thay đổi',

  'profile.consent.title': 'Dữ liệu CV & quyền riêng tư',
  'profile.consent.description':
    'Khi bạn đồng ý, hệ thống được xử lý nội dung CV (kỹ năng, kinh nghiệm) để tính độ phù hợp với JD. Thông tin liên hệ nhạy cảm trong CV luôn được ẩn danh hóa trước khi lưu. Nội dung CV được gửi tới Google Gemini để bóc tách. Xem {policy}.',
  'profile.consent.granted': 'Đã đồng ý xử lý dữ liệu CV',
  'profile.consent.notGranted': 'Chưa đồng ý xử lý dữ liệu CV',
  'profile.consent.since': 'Từ: {date}',
  'profile.consent.revoking': 'Đang thu hồi…',
  'profile.consent.revoke': 'Thu hồi đồng ý',
  'profile.consent.grant': 'Đồng ý xử lý dữ liệu CV',

  'profile.delete.title': 'Xoá tài khoản',
  'profile.delete.description':
    'Xoá vĩnh viễn tài khoản cùng toàn bộ dữ liệu: CV, JD, báo cáo độ phù hợp, bản CV theo JD, lịch sử và kết quả phỏng vấn. Không thể khôi phục.',
  'profile.delete.open': 'Tôi muốn xoá tài khoản',
  'profile.delete.password': 'Mật khẩu (nếu bạn đăng ký bằng email)',
  'profile.delete.confirmation': 'Hoặc gõ {phrase} (nếu bạn đăng nhập bằng Google)',
  'profile.delete.deleting': 'Đang xoá…',
  'profile.delete.submit': 'Xoá vĩnh viễn',
} as const;

const en = {
  'profile.title': 'Profile',
  'profile.subtitle': 'Information used to personalise your interview experience.',
  'profile.avatarAlt': 'Avatar of {name}',
  'profile.avatarFallback': 'Default avatar {initials}',
  'profile.loggingOut': 'Signing out…',
  'profile.logout': 'Sign out',
  'profile.loading': 'Loading profile…',
  'profile.saved': 'Profile updated',
  'profile.email': 'Email',
  'profile.role': 'Role',
  'profile.fullName': 'Full name',
  'profile.currentLevel': 'Current level',
  'profile.levelNotSet': 'Not set',
  'profile.avatarUrl': 'Avatar (URL)',
  'profile.githubUrl': 'GitHub URL',
  'profile.linkedinUrl': 'LinkedIn URL',
  'profile.bio': 'About you',
  'profile.bioPlaceholder': 'E.g. 3 years of backend experience, passionate about microservice architecture…',
  'profile.bioHint': 'Up to 500 characters. Shown in your interview profile.',
  'profile.changePassword': 'Change password',
  'profile.saving': 'Saving…',
  'profile.save': 'Save changes',

  'profile.consent.title': 'CV data & privacy',
  'profile.consent.description':
    'When you agree, the system may process your CV content (skills, experience) to calculate the fit with a JD. Sensitive contact details in the CV are always anonymised before storage. The CV content is sent to Google Gemini for extraction. See the {policy}.',
  'profile.consent.granted': 'You agreed to CV data processing',
  'profile.consent.notGranted': 'You have not agreed to CV data processing',
  'profile.consent.since': 'Since: {date}',
  'profile.consent.revoking': 'Withdrawing…',
  'profile.consent.revoke': 'Withdraw consent',
  'profile.consent.grant': 'Agree to CV data processing',

  'profile.delete.title': 'Delete account',
  'profile.delete.description':
    'Permanently delete your account and all data: CVs, JDs, fit reports, JD-tailored CVs, interview history and results. This cannot be undone.',
  'profile.delete.open': 'I want to delete my account',
  'profile.delete.password': 'Password (if you signed up with email)',
  'profile.delete.confirmation': 'Or type {phrase} (if you sign in with Google)',
  'profile.delete.deleting': 'Deleting…',
  'profile.delete.submit': 'Delete permanently',
};

export const profile = { vi, en } satisfies DictionaryModule<typeof vi>;
