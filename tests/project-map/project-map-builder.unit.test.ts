// Tác dụng: Kiểm thử hàm dựng sơ đồ luồng chức năng: đọc dòng "Tác dụng", nhận diện khai báo hàm /
//   endpoint, gán id, gom mô tả file, giữ mô tả does / how / note và báo lỗi khi file / hàm / endpoint không còn
//   tồn tại hoặc bước thiếu / quá dài mô tả does.
import { describe, expect, it } from 'vitest';

import { DOES_MAX_LENGTH, FeatureFlowSpec } from '../../src/services/project-map/flow-types';
import {
  buildProjectMap,
  hasRouteDeclaration,
  hasSymbolDeclaration,
  readFileDescription
} from '../../src/services/project-map/project-map-builder';

const fakeReader = (files: Record<string, string>) => (path: string) => files[path] ?? null;

describe('readFileDescription', () => {
  it('đọc dòng Tác dụng một dòng', () => {
    expect(readFileDescription('// Tác dụng: Chấm điểm CV.\nimport x from "y";')).toBe('Chấm điểm CV.');
  });

  it('nối các dòng tiếp theo bắt đầu bằng "//   "', () => {
    const source = '// Tác dụng: Dòng một\n//   dòng hai\n//   dòng ba.\n// comment thường\nconst a = 1;';
    expect(readFileDescription(source)).toBe('Dòng một dòng hai dòng ba.');
  });

  it('bỏ qua BOM và CRLF', () => {
    expect(readFileDescription('﻿// Tác dụng: Có BOM.\r\nconst a = 1;')).toBe('Có BOM.');
  });

  it('trả null khi dòng đầu không phải Tác dụng', () => {
    expect(readFileDescription("import x from 'y';\n// Tác dụng: muộn")).toBeNull();
    expect(readFileDescription('// Tác dụng:   ')).toBeNull();
  });
});

describe('hasSymbolDeclaration', () => {
  const source = [
    'export function compute() {}',
    'export class FitEngine {',
    '  async assess(userId: string) {}',
    '  private loadInputs<T>(x: T) {}',
    '  answerTurn = catchAsync(async () => {});',
    '  handler = this.run.bind(this);',
    '}',
    'export const fitApi = {',
    '  getById: async (id: string) => id,',
    '};',
    'interface IThing {}',
    'useSomething(compute);'
  ].join('\n');

  it.each(['compute', 'FitEngine', 'assess', 'loadInputs', 'answerTurn', 'handler', 'fitApi', 'getById', 'IThing'])(
    'nhận ra khai báo %s',
    (symbol) => {
      expect(hasSymbolDeclaration(source, symbol)).toBe(true);
    }
  );

  it('không nhận lời gọi hàm hay tên không tồn tại', () => {
    expect(hasSymbolDeclaration(source, 'useSomething')).toBe(false);
    expect(hasSymbolDeclaration(source, 'missingFn')).toBe(false);
    expect(hasSymbolDeclaration(source, 'comp')).toBe(false);
  });
});

describe('hasRouteDeclaration', () => {
  const source = "router.post(\n  '/:id/turns',\n  validate(x),\n  c.answerTurn\n);\nrouter.get('/', c.list);";

  it('khớp đúng method + path', () => {
    expect(hasRouteDeclaration(source, 'POST', '/:id/turns')).toBe(true);
    expect(hasRouteDeclaration(source, 'GET', '/')).toBe(true);
  });

  it('sai method hoặc path thì không khớp', () => {
    expect(hasRouteDeclaration(source, 'GET', '/:id/turns')).toBe(false);
    expect(hasRouteDeclaration(source, 'POST', '/:id/turn')).toBe(false);
  });
});

describe('buildProjectMap', () => {
  const files = {
    'src/a.ts': '// Tác dụng: File A.\nexport function doA() {}',
    'src/b.ts': '// Tác dụng: File B.\nexport class B {}',
    'src/routes/x.route.ts': "// Tác dụng: Route X.\nrouter.get('/items', c.list);",
    'src/no-header.ts': 'export const z = 1;'
  };

  const spec = (overrides: Partial<FeatureFlowSpec> = {}): FeatureFlowSpec => ({
    id: 'demo',
    title: 'Demo',
    group: 'USER',
    summary: 'Tóm tắt',
    children: [
      {
        title: 'Bước A',
        layer: 'service',
        file: 'src/a.ts',
        symbols: ['doA'],
        does: 'Làm A.',
        how: ['Bước 1.', 'Bước 2.'],
        note: 'Lưu ý A.',
        children: [
          { title: 'Bước B', layer: 'model', file: 'src/b.ts', does: 'Lưu B.' },
          { title: 'Lại A', layer: 'service', file: 'src/a.ts', does: 'Làm A lần nữa.' }
        ]
      },
      {
        title: 'GET /items',
        layer: 'route',
        file: 'src/routes/x.route.ts',
        endpoint: { method: 'GET', path: '/items', fullPath: '/api/v1/x/items' },
        does: 'Cửa vào danh sách.'
      }
    ],
    ...overrides
  });

  it('gán id theo vị trí, đếm ô và gom mô tả file không trùng lặp', () => {
    const { map, problems } = buildProjectMap([spec()], fakeReader(files));

    expect(problems).toEqual([]);
    const feature = map.features[0];
    expect(feature.children.map((node) => node.id)).toEqual(['demo.0', 'demo.1']);
    expect(feature.children[0].children.map((node) => node.id)).toEqual(['demo.0.0', 'demo.0.1']);
    expect(feature.nodeCount).toBe(4);
    expect(map.stats).toEqual({ features: 1, nodes: 4, files: 3 });
    expect(map.fileDescriptions).toEqual({
      'src/a.ts': 'File A.',
      'src/b.ts': 'File B.',
      'src/routes/x.route.ts': 'Route X.'
    });
    expect(Object.keys(map.fileDescriptions)).toEqual([...Object.keys(map.fileDescriptions)].sort());
    expect(feature.children[1].endpoint?.fullPath).toBe('/api/v1/x/items');
    expect(map.schemaVersion).toBe(2);
    expect(feature.children[0]).toMatchObject({ does: 'Làm A.', how: ['Bước 1.', 'Bước 2.'], note: 'Lưu ý A.' });
    expect(feature.children[0].children[0].how).toBeUndefined();
  });

  it('báo lỗi khi file không tồn tại, thiếu hàm, thiếu dòng Tác dụng hoặc endpoint sai', () => {
    const broken = spec({
      children: [
        { title: 'Mất file', layer: 'service', file: 'src/gone.ts', does: 'x' },
        { title: 'Mất hàm', layer: 'service', file: 'src/a.ts', symbols: ['doA', 'renamedFn'], does: 'x' },
        { title: 'Không header', layer: 'service', file: 'src/no-header.ts', does: 'x' },
        {
          title: 'Route sai',
          layer: 'route',
          file: 'src/routes/x.route.ts',
          endpoint: { method: 'POST', path: '/items', fullPath: '/api/v1/x/items' },
          does: 'x'
        },
        { title: 'Hàm không có file', layer: 'service', symbols: ['x'], does: 'x' }
      ]
    });

    const { problems } = buildProjectMap([broken], fakeReader(files));
    const messages = problems.map((problem) => `${problem.nodeId}: ${problem.message}`);

    expect(messages).toEqual([
      'demo.0: Không tìm thấy file "src/gone.ts".',
      'demo.1: Không thấy khai báo "renamedFn" trong "src/a.ts".',
      'demo.2: File "src/no-header.ts" thiếu dòng "// Tác dụng:" ở đầu file.',
      `demo.3: Không thấy "router.post('/items'" trong "src/routes/x.route.ts".`,
      'demo.4: Có symbols/endpoint nhưng không có file.'
    ]);
  });

  it('báo lỗi mã chức năng trùng, sai định dạng hoặc chưa có bước', () => {
    const { problems } = buildProjectMap(
      [spec(), spec(), spec({ id: 'Bad_Id', children: [] })],
      fakeReader(files)
    );
    expect(problems.map((problem) => problem.message)).toEqual([
      'Mã chức năng bị trùng.',
      'Mã chức năng phải viết kebab-case.',
      'Chức năng chưa có bước nào.'
    ]);
  });

  it('báo lỗi khi bước thiếu does, does quá dài hoặc có ý how rỗng', () => {
    const { problems } = buildProjectMap(
      [
        spec({
          children: [
            { title: 'Không does', layer: 'service', file: 'src/a.ts' },
            { title: 'Does dài', layer: 'service', file: 'src/a.ts', does: 'x'.repeat(DOES_MAX_LENGTH + 1) },
            { title: 'How rỗng', layer: 'group', does: 'Nhóm.', how: ['Có ý.', '  '], children: [] }
          ]
        })
      ],
      fakeReader(files)
    );
    expect(problems.map((problem) => problem.nodeId)).toEqual(['demo.0', 'demo.1', 'demo.2']);
    expect(problems[0].message).toContain('thiếu mô tả "does"');
    expect(problems[1].message).toContain(`tối đa ${DOES_MAX_LENGTH}`);
    expect(problems[2].message).toContain('ý "how" rỗng');
  });

  it('đọc mỗi file một lần dù nhiều ô dùng chung', () => {
    const reads: string[] = [];
    buildProjectMap([spec()], (path) => {
      reads.push(path);
      return fakeReader(files)(path);
    });
    expect(reads.filter((path) => path === 'src/a.ts')).toHaveLength(1);
  });
});
