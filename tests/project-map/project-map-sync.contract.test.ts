// Tác dụng: Kiểm tra sơ đồ luồng chức năng còn khớp với code: mọi file / hàm / endpoint được khai báo
//   trong services/project-map/flows/ còn tồn tại và file project-map.generated.json đã được sinh lại.
//   Fail → sửa khai báo luồng rồi chạy `npm run project-map:generate`.
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

import {
  BACKEND_ROOT,
  buildProjectMapFromDisk,
  GENERATED_MAP_PATH,
  serializeProjectMap
} from '../../src/services/project-map/project-map-source';

describe('Sơ đồ luồng chức năng khớp mã nguồn', () => {
  const result = buildProjectMapFromDisk();

  it('mọi file, hàm, endpoint được tham chiếu đều tồn tại', () => {
    const problems = result.problems.map((problem) => `[${problem.nodeId}] ${problem.message}`);
    expect(problems).toEqual([]);
  });

  it('project-map.generated.json đã được sinh lại sau thay đổi gần nhất (npm run project-map:generate)', () => {
    const committed = fs.readFileSync(GENERATED_MAP_PATH, 'utf8').replace(/\r\n/g, '\n');
    expect(committed === serializeProjectMap(result)).toBe(true);
  });

  it('có đủ 4 nhóm và mỗi chức năng có ít nhất một bước', () => {
    const groups = new Set(result.map.features.map((feature) => feature.group));
    expect([...groups].sort()).toEqual(['ADMIN', 'INTERVIEW', 'SYSTEM', 'USER']);
    for (const feature of result.map.features) {
      expect(feature.nodeCount, feature.id).toBeGreaterThan(0);
    }
  });

  it('mọi route admin đều có mặt trên sơ đồ', () => {
    const routeFiles = fs
      .readdirSync(path.join(BACKEND_ROOT, 'src', 'routes'))
      .filter((name) => /^admin-.*\.route\.ts$/.test(name))
      .map((name) => `src/routes/${name}`);
    const referenced = new Set(Object.keys(result.map.fileDescriptions));
    expect(routeFiles.filter((file) => !referenced.has(file))).toEqual([]);
  });
});
