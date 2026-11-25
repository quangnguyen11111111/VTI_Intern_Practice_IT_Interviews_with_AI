// Tác dụng: Dựng sơ đồ luồng từ mã nguồn trên ổ đĩa (đọc file thật trong thư mục backend/) và đường dẫn
//   file JSON đã sinh. Chỉ dùng lúc phát triển (script generate + test đồng bộ), không dùng khi server chạy.
import fs from 'fs';
import path from 'path';

import { PROJECT_FLOWS } from './flows';
import { buildProjectMap, BuildProjectMapResult, ReadSourceFile } from './project-map-builder';

/** Thư mục `backend/` (file này nằm ở backend/src/services/project-map/). */
export const BACKEND_ROOT = path.resolve(__dirname, '..', '..', '..');

export const GENERATED_MAP_PATH = path.join(__dirname, 'project-map.generated.json');

/** Đọc file theo đường dẫn tương đối, không cho thoát ra ngoài `rootDir`. */
export const createDiskReader =
  (rootDir: string): ReadSourceFile =>
  (relativePath) => {
    const absolute = path.resolve(rootDir, relativePath);
    if (absolute !== rootDir && !absolute.startsWith(rootDir + path.sep)) return null;
    try {
      return fs.readFileSync(absolute, 'utf8');
    } catch {
      return null;
    }
  };

export const buildProjectMapFromDisk = (rootDir: string = BACKEND_ROOT): BuildProjectMapResult =>
  buildProjectMap(PROJECT_FLOWS, createDiskReader(rootDir));

/** Chuỗi JSON đúng định dạng được ghi vào file (để so sánh khi kiểm tra đồng bộ). */
export const serializeProjectMap = (result: BuildProjectMapResult): string =>
  `${JSON.stringify(result.map, null, 2)}\n`;
