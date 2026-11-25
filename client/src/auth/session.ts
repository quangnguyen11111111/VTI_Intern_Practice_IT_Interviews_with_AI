// Tác dụng: Access token chỉ giữ trong bộ nhớ; refresh token nằm trong cookie HttpOnly do server đặt (M7), JavaScript
//   không đọc được. `sessionStorage` chỉ giữ CỜ "tab này đang đăng nhập" (key `ME_ai_session`) để biết khi tải lại
//   trang có nên gọi /auth/refresh không; cờ không phải bí mật.
const SESSION_HINT_KEY = "ME_ai_session";
// Truoc M7 refresh token luu nguyen van o day; xoa di neu con sot tu phien ban cu.
const LEGACY_REFRESH_TOKEN_KEY = "ME_ai_refresh_token";
let accessToken: string | null = null;

export const getAccessToken = () => accessToken;

export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

export const hasSessionHint = () => {
  try {
    return typeof window !== "undefined" && window.sessionStorage.getItem(SESSION_HINT_KEY) === "1";
  } catch {
    return false;
  }
};

export const setSessionHint = (active: boolean) => {
  try {
    if (typeof window === "undefined") return;
    window.sessionStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY);
    if (active) window.sessionStorage.setItem(SESSION_HINT_KEY, "1");
    else window.sessionStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // sessionStorage bi chan: phien chi song trong bo nho, tai lai trang thi phai dang nhap lai.
  }
};

export const clearSession = () => {
  setAccessToken(null);
  setSessionHint(false);
};
