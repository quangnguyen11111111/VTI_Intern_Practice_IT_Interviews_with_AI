// Tác dụng: Hằng số chính sách retention.
export const DAY_MS = 24 * 60 * 60 * 1000;
export const TERMINAL_STATUSES = ['COMPLETED', 'FAILED', 'ABANDONED'] as const;
// Moc xoa du lieu (30 ngay noi dung, 365 ngay ban ghi) duoc dat luc phien ket thuc trong InterviewOperationProcessor
// (commitEvaluation / handleProviderFailure); M1 da go terminalUpdate cua luong cu.
