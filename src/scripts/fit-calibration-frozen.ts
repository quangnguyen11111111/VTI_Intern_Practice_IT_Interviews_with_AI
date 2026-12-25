// Tác dụng: Đóng băng bản bóc tách JD/CV của bộ hiệu chuẩn Fit (FITJ-2): lưu hồ sơ đã bóc tách ra file JSON (id kỹ
//   năng / role đổi thành mã), nạp lại vào MongoDB tạm để chấm Fit nhiều lần trên CÙNG đầu vào, 0 token bóc tách.
/*
 * Dùng bởi src/scripts/fit-calibration.ts (`--set --save-frozen` ghi, `--frozen` đọc).
 * Vì sao: bóc tách có nhiễu (FITJ-1: Flash lệch 3–6 điểm / cặp giữa hai lần chạy). Muốn so "công thức cũ" với "LLM phán
 * từng yêu cầu" (FITJ-3) hay hai bộ trọng số (FITJ-5) thì đầu vào phải đứng yên, nếu không chênh lệch đo được lẫn nhiễu.
 * DB tạm mỗi lần seed sinh ObjectId mới cho SkillNode / Role, nên file lưu MÃ (skill:REACT, role:FRONTEND_DEVELOPER)
 * thay cho id, lúc nạp đổi ngược lại theo seed của lần chạy đó.
 */
import { createHash } from 'node:crypto';
import { Types } from 'mongoose';

export const FROZEN_PROFILES_PATH = 'docs/metrics/fit-calibration-frozen-profiles.json';

/** Bỏ khi đóng băng: định danh / mốc thời gian của lần chạy cũ, và hạn xoá chữ gốc (nạp lại phải là null, nếu không
 *  chỉ mục TTL của MongoDB xoá luôn hồ sơ giữa lúc chạy). */
const DROP_KEYS = new Set(['_id', '__v', 'userId', 'createdAt', 'updatedAt', 'rawTextTtlAt']);

export interface FrozenEntry {
  /** sha256 của chữ JD / CV trong fit-calibration-set.ts lúc đóng băng: chữ đổi thì bản đóng băng hết hiệu lực. */
  textHash: string;
  profile: Record<string, unknown>;
}

export interface FrozenProfilesFile {
  /** Cấu hình bóc tách đã tạo ra các hồ sơ này. */
  extraction: { model: string; temperature: number; extractorVersion: string };
  frozenAt: string;
  jds: Record<string, FrozenEntry>;
  cvs: Record<string, FrozenEntry>;
}

export const textHash = (text: string) => createHash('sha256').update(text).digest('hex');

const isObjectId = (value: unknown): value is Types.ObjectId => value instanceof Types.ObjectId;

/**
 * Đổi một hồ sơ (bản lean) sang dạng lưu file: ObjectId → { $ref: 'skill:MÃ' } theo `idToRef`, Date → chuỗi ISO, bỏ
 * DROP_KEYS ở mọi tầng. Gặp ObjectId không có trong `idToRef` thì báo lỗi kèm đường dẫn, để không lưu id "chết".
 */
export function freezeProfile(value: unknown, idToRef: Map<string, string>, path = '$'): unknown {
  if (isObjectId(value)) {
    const ref = idToRef.get(value.toString());
    if (!ref) throw new Error(`Đóng băng: ObjectId không rõ loại ở ${path}`);
    return { $ref: ref };
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item, i) => freezeProfile(item, idToRef, `${path}[${i}]`));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value)) {
      if (DROP_KEYS.has(key)) continue;
      out[key] = freezeProfile(child, idToRef, `${path}.${key}`);
    }
    return out;
  }
  return value;
}

/** Ngược lại với freezeProfile: { $ref } → ObjectId của lần seed hiện tại. Mã không còn trong seed thì báo lỗi. */
export function thawProfile(value: unknown, refToId: Map<string, Types.ObjectId>, path = '$'): unknown {
  if (Array.isArray(value)) return value.map((item, i) => thawProfile(item, refToId, `${path}[${i}]`));
  if (value && typeof value === 'object') {
    const ref = (value as { $ref?: unknown }).$ref;
    if (typeof ref === 'string' && Object.keys(value).length === 1) {
      const id = refToId.get(ref);
      if (!id) throw new Error(`Nạp bản đóng băng: không có ${ref} trong seed hiện tại (${path})`);
      return id;
    }
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value)) out[key] = thawProfile(child, refToId, `${path}.${key}`);
    return out;
  }
  return value;
}
