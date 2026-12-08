# `client/src/i18n/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Song ngữ giao diện VI/EN (F-13, tự viết, không dùng thư viện). Một ngôn ngữ chung cho toàn app, lưu ở localStorage (`ui_language`, mặc định `vi`), chọn bằng nút VI/EN trên thanh điều hướng.

**Cách dùng trong component:**

```tsx
const { t, tKey, tRich, lang } = useT();
<p>{t('nav.history')}</p>                                   // chữ tĩnh
<p>{t('some.key', { count: 3 })}</p>                        // chữ có tham số {count}
<p>{tRich('some.key', { count: <strong>3</strong> })}</p>   // tham số là phần tử React (giữ in đậm)
<p>{tKey(errors.email?.message)}</p>                        // message lỗi form: là key thì dịch, không thì giữ nguyên
setError(describeError(err, 'cv.error.save'));              // lỗi bắt được: message đã dịch của ApiError, không có thì câu dự phòng
```

Không dùng mẫu cũ `err instanceof Error ? err.message : '...'`: `request()` ném ApiError là object thường (không phải `Error`) nên mẫu đó luôn rơi vào câu dự phòng và nuốt mất lỗi thật của server.

Code ngoài React (hàm thuần, xuất file DOCX) dùng `translate(getLanguage(), key)`; ngày giờ dùng `toLocaleString(localeOf(lang))`. Bảng nhãn ở cấp module khai báo KEY (vd `FIT_BAND_LABEL_KEY`), không khai báo chữ, để chữ đổi theo ngôn ngữ lúc vẽ.

**Thêm chữ mới:** thêm key vào module phù hợp trong `messages/` (xem README ở đó), cả phần `vi` lẫn `en`. Quên bản en thì `tsc` báo lỗi.

**Lỗi API:** `auth/apiClient.ts` dịch `message` theo `code` bằng `localizeError` (bảng `errorMessages.ts`) và giữ `serverMessage` gốc. Màn hình có ngôn ngữ riêng (phòng phỏng vấn) dùng `localizeThrownError(err, lang)`. Thêm mã lỗi mới ở backend thì thêm dòng `en` vào bảng; nếu message server là tiếng Anh / chữ kỹ thuật thì thêm cả `vi`.

**Ngoài phạm vi:** nội dung server / AI sinh ra (câu hỏi, feedback, thông điệp lint CV) đã có `{en, vi}` trong dữ liệu hoặc là dữ liệu người dùng.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| `messages/` | Từ điển chia theo module (`common`, `auth`, `intake`, `fit`, `setup`, `cv`, `history`, `result`, `profile`, `home`, `room`, `admin`, `projectMap`), mỗi module `{ vi, en }`; `vi.ts` / `en.ts` gộp lại, `MessageKey` lấy từ `vi.ts`. |

## Các file

| File | Tác dụng |
|---|---|
| [`errorMessages.ts`](errorMessages.ts) | Dịch lỗi API theo `code` (F-13). Tiếng Anh: dùng bản `en` của bảng; tiếng Việt: dùng message của server, trừ mã mà server trả tiếng Anh / chữ kỹ thuật thì dùng bản `vi`. Mã chưa có trong bảng: giữ message server. `describeError(err, fallbackKey)` cho chỗ hiển thị lỗi bắt được. |
| [`i18n.test.tsx`](i18n.test.tsx) | Kiểm thử i18n: hàm dịch + tham số, từ điển en khớp key và tên tham số với vi, `translateRich`, `translateMaybeKey`, `describeError`, quy tắc dịch lỗi theo code, store localStorage + `<html lang>`, nút VI/EN. |
| [`LanguageToggle.tsx`](LanguageToggle.tsx) | Nút chuyển ngôn ngữ giao diện VI / EN, dùng trên thanh điều hướng; ghi vào languageStore. |
| [`languageStore.ts`](languageStore.ts) | Zustand store ngôn ngữ giao diện chung: đọc/ghi localStorage, đồng bộ thuộc tính `lang` của thẻ `<html>`; `getLanguage()` cho code ngoài React; `localeOf(lang)` cho định dạng ngày giờ. |
| [`translate.ts`](translate.ts) | Hàm dịch thuần `translate(lang, key, params)`, `translateRich` (tham số là phần tử React), `translateMaybeKey`, và hook `useT()` trả `{ t, tKey, tRich, lang, setLang }`. |
