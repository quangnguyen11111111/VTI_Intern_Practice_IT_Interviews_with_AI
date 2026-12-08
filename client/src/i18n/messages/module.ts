// Tác dụng: Kiểu chung cho một module từ điển: bản vi (gốc, khai báo key) + bản en bắt buộc đủ cùng bộ key.
export interface DictionaryModule<V extends Record<string, string>> {
  vi: V;
  en: Record<keyof V, string>;
}
