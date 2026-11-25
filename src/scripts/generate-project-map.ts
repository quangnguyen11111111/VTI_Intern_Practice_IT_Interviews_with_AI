// Tác dụng: `npm run project-map:generate`: dựng sơ đồ luồng chức năng từ khai báo trong
//   services/project-map/flows/ + dòng "Tác dụng" của từng file, kiểm tra file / hàm còn tồn tại rồi ghi
//   project-map.generated.json. Thêm `--check` để chỉ kiểm tra file JSON có khớp code không (không ghi).
import fs from 'fs';

import {
  buildProjectMapFromDisk,
  GENERATED_MAP_PATH,
  serializeProjectMap
} from '../services/project-map/project-map-source';

const checkOnly = process.argv.includes('--check');
const result = buildProjectMapFromDisk();

if (result.problems.length > 0) {
  console.error(`Sơ đồ có ${result.problems.length} lỗi, chưa ghi file:`);
  for (const problem of result.problems) {
    console.error(`  [${problem.nodeId}] ${problem.message}`);
  }
  process.exit(1);
}

const next = serializeProjectMap(result);
// Chuẩn hoá CRLF → LF: git trên Windows có thể checkout file JSON với CRLF.
const current = fs.existsSync(GENERATED_MAP_PATH)
  ? fs.readFileSync(GENERATED_MAP_PATH, 'utf8').replace(/\r\n/g, '\n')
  : '';
const { features, nodes, files } = result.map.stats;

if (checkOnly) {
  if (current !== next) {
    console.error('project-map.generated.json đã cũ. Chạy: npm run project-map:generate');
    process.exit(1);
  }
  console.log(`Sơ đồ khớp code: ${features} chức năng, ${nodes} ô, ${files} file.`);
} else if (current === next) {
  console.log(`Không có thay đổi: ${features} chức năng, ${nodes} ô, ${files} file.`);
} else {
  fs.writeFileSync(GENERATED_MAP_PATH, next, 'utf8');
  console.log(`Đã ghi ${GENERATED_MAP_PATH}: ${features} chức năng, ${nodes} ô, ${files} file.`);
}
