// Tác dụng: Phân loại lỗi provider.
import { AppError } from '../../utils/AppError';
export class AiProviderContractError extends Error {
  readonly safeCode = 'AI_OUTPUT_INVALID';

  constructor(message = 'AI provider output did not satisfy the contract') {
    super(message);
    this.name = 'AiProviderContractError';
  }
}

// Output AI dung khuon nhung tu mau thuan (vd diem 4 chieu lech xa diem tong tinh tu diem tung cau).
// Khac AiProviderContractError: day la loi "ngau nhien" cua model, goi lai thuong ra ket qua nhat quan,
// nen duoc THU LAI (van bao ma an toan AI_OUTPUT_INVALID).
export class AiInconsistentOutputError extends Error {
  readonly safeCode = 'AI_OUTPUT_INVALID';

  constructor(message = 'AI provider output is internally inconsistent') {
    super(message);
    this.name = 'AiInconsistentOutputError';
  }
}

export interface ClassifiedProviderError {
  retryable: boolean;
  safeCode: 'AI_RATE_LIMITED' | 'AI_TIMEOUT' | 'AI_DEPENDENCY_UNAVAILABLE' | 'AI_OUTPUT_INVALID';
}

export const classifyProviderError = (error: unknown): ClassifiedProviderError => {
  if (error instanceof AiInconsistentOutputError) {
    return { retryable: true, safeCode: 'AI_OUTPUT_INVALID' };
  }
  if (error instanceof AiProviderContractError || error instanceof SyntaxError) {
    return { retryable: false, safeCode: 'AI_OUTPUT_INVALID' };
  }
  // Loi da boc thanh AppError (provider-retry, provider): doc theo MA. AppError.status la chuoi 'fail'/'error'
  // nen truoc day nhanh "status" ben duoi khong bao gio doc duoc 503 -> moi loi provider bi coi la output sai,
  // khong thu lai (phat hien khi chay bo danh gia C3).
  if (error instanceof AppError) {
    switch (error.code) {
      case 'AI_PROVIDER_UNAVAILABLE':
        return { retryable: true, safeCode: 'AI_DEPENDENCY_UNAVAILABLE' };
      case 'AI_QUOTA_EXHAUSTED':
        return { retryable: false, safeCode: 'AI_RATE_LIMITED' };
      case 'AI_PROVIDER_REJECTED':
        return { retryable: false, safeCode: 'AI_DEPENDENCY_UNAVAILABLE' };
      default:
        return { retryable: false, safeCode: 'AI_OUTPUT_INVALID' };
    }
  }

  const candidate = error as {
    status?: number;
    statusCode?: number;
    code?: string;
    message?: string;
    response?: { status?: number };
  };
  const numeric = (value: unknown) => (typeof value === 'number' ? value : undefined);
  const status = numeric(candidate?.status) ?? numeric(candidate?.statusCode) ?? numeric(candidate?.response?.status);
  const code = String(candidate?.code ?? '').toUpperCase();
  const message = String(candidate?.message ?? '').toLowerCase();

  if (status === 429) {
    return { retryable: true, safeCode: 'AI_RATE_LIMITED' };
  }
  if (
    code === 'ETIMEDOUT' ||
    code === 'ESOCKETTIMEDOUT' ||
    code === 'UND_ERR_CONNECT_TIMEOUT' ||
    message.includes('timeout') ||
    message.includes('timed out')
  ) {
    return { retryable: true, safeCode: 'AI_TIMEOUT' };
  }
  if (typeof status === 'number' && status >= 500 && status <= 599) {
    return { retryable: true, safeCode: 'AI_DEPENDENCY_UNAVAILABLE' };
  }

  return { retryable: false, safeCode: 'AI_OUTPUT_INVALID' };
};
