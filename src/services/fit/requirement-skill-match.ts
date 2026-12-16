// Tác dụng: FITAND-1 (0 token): từ câu gốc của một yêu cầu JD, quyết định các kỹ năng của nó là "hoặc" (ANY: "Redux
//   hoặc Zustand", "Java/Kotlin", "một trong các framework") hay "và" (ALL: "JavaScript và ReactJS", "Jest, RTL").
/*
 * Vì sao: AI bóc "Tối thiểu 1 năm kinh nghiệm với JavaScript và ReactJS" thành MỘT yêu cầu có hai kỹ năng, và FitEngine
 * cũ luôn lấy kỹ năng khớp tốt nhất, tức là "hoặc": CV dùng Vue (có JavaScript, không có React) vẫn MET.
 * Mặc định là ALL vì JD liệt kê kỹ năng thường là cần cả; chỉ khi câu có dấu hiệu lựa chọn mới là ANY.
 * Câu gốc rỗng (hồ sơ cũ) → ANY, giữ hành vi cũ.
 */

export type SkillMatchMode = 'ANY' | 'ALL';

// Chữ đã bỏ dấu + viết thường: "hoặc" → "hoac", "một trong" → "mot trong".
const ANY_WORDS = [
  /\bhoac\b/,
  /\bor\b/,
  /\beither\b/,
  /\bmot trong\b/,
  /\bit nhat mot\b/,
  /\bat least one\b/,
  /\bone of\b/,
  /\bany of\b/,
  /\bbat ky\b/,
  // "Thành thạo một framework: React, Vue, Angular" / "một ngôn ngữ ..." / "một hệ quản trị CSDL ..."
  /\bmot (framework|thu vien|ngon ngu|cong cu|he quan tri|nen tang|cloud)\b/,
];

// "/" là lựa chọn ("Java/Kotlin", "Redux / Zustand"), trừ các cụm cố định có dấu "/".
const SLASH_COMPOUNDS = /\b(ci\/cd|html\/css|ui\/ux|tcp\/ip|i\/o|a\/b|b2b\/b2c|front-?end\/back-?end)\b/g;

function normalize(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export function requirementSkillMatch(rawLabel: string | null | undefined): SkillMatchMode {
  const text = normalize(rawLabel ?? '').trim();
  if (!text) return 'ANY';
  if (ANY_WORDS.some((pattern) => pattern.test(text))) return 'ANY';
  if (text.replace(SLASH_COMPOUNDS, ' ').includes('/')) return 'ANY';
  return 'ALL';
}
