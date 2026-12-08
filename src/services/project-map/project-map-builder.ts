// Tác dụng: Dựng sơ đồ luồng chức năng từ khai báo viết tay: gán id cho từng ô, giữ mô tả does / how / note, đọc
//   dòng `// Tác dụng:` của file làm mô tả, kiểm tra file / hàm / endpoint còn tồn tại và mỗi bước có `does` hợp lệ
//   (trả danh sách lỗi). Hàm thuần, việc đọc file được truyền vào nên test được không cần ổ đĩa.
import {
  DOES_MAX_LENGTH,
  FEATURE_GROUPS,
  FeatureFlowSpec,
  FlowStepSpec,
  ProjectMap,
  ProjectMapFeature,
  ProjectMapNode,
  ProjectMapProblem
} from './flow-types';

/** Trả nội dung file (đường dẫn tương đối với `backend/`) hoặc `null` nếu không có. */
export type ReadSourceFile = (relativePath: string) => string | null;

export interface BuildProjectMapResult {
  map: ProjectMap;
  problems: ProjectMapProblem[];
}

const HEADER_PREFIX = /^\/\/\s*Tác dụng:\s*/;
const HEADER_CONTINUATION = /^\/\/\s{2,}(\S.*)$/;

/** Đọc mô tả "Tác dụng" ở đầu file (dòng 1 + các dòng `//   ...` nối tiếp). */
export const readFileDescription = (source: string): string | null => {
  const lines = source.replace(/^﻿/, '').split(/\r?\n/);
  if (!lines[0] || !HEADER_PREFIX.test(lines[0])) return null;

  const parts = [lines[0].replace(HEADER_PREFIX, '').trim()];
  for (let i = 1; i < lines.length; i += 1) {
    const match = HEADER_CONTINUATION.exec(lines[i]);
    if (!match) break;
    parts.push(match[1].trim());
  }
  return parts.join(' ').trim() || null;
};

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Kiểm tra `symbol` có được KHAI BÁO trong file không: function/class/const/interface/type,
 * method của class, thuộc tính arrow (`name = async (...)`) hoặc khoá của object (`name: ...`).
 */
export const hasSymbolDeclaration = (source: string, symbol: string): boolean => {
  const name = escapeRegex(symbol);
  const keywordDeclaration = new RegExp(`\\b(?:function\\*?|class|const|let|var|interface|type|enum)\\s+${name}\\b`);
  if (keywordDeclaration.test(source)) return true;

  // Method / thuộc tính / khoá object ở đầu dòng. `name(...);` cả dòng là câu lệnh GỌI hàm, bỏ qua.
  const memberDeclaration = new RegExp(
    `^\\s*(?:(?:export|default|public|private|protected|static|readonly|abstract|override|async|get|set)\\s+)*${name}\\s*(?:<[^>\\n]*>)?\\s*(\\(|=|:|\\?:)`
  );
  return source.split(/\r?\n/).some((line) => {
    const match = memberDeclaration.exec(line);
    if (!match) return false;
    return !(match[1] === '(' && /\)\s*;\s*$/.test(line));
  });
};

/** Kiểm tra file route có khai báo `router.<method>('<path>'` không. */
export const hasRouteDeclaration = (source: string, method: string, path: string): boolean => {
  const pattern = new RegExp(
    `router\\.${method.toLowerCase()}\\(\\s*['"\`]${escapeRegex(path)}['"\`]`
  );
  return pattern.test(source);
};

interface BuildContext {
  readFile: ReadSourceFile;
  problems: ProjectMapProblem[];
  descriptions: Map<string, string>;
  sourceCache: Map<string, string | null>;
}

const readCached = (ctx: BuildContext, file: string): string | null => {
  if (!ctx.sourceCache.has(file)) ctx.sourceCache.set(file, ctx.readFile(file));
  return ctx.sourceCache.get(file) ?? null;
};

const buildNode = (step: FlowStepSpec, id: string, ctx: BuildContext): ProjectMapNode => {
  const node: ProjectMapNode = {
    id,
    title: step.title,
    layer: step.layer,
    children: []
  };
  if (step.file) node.file = step.file;
  if (step.symbols?.length) node.symbols = [...step.symbols];
  if (step.endpoint) node.endpoint = { ...step.endpoint };
  if (step.does) node.does = step.does;
  if (step.how?.length) node.how = [...step.how];
  if (step.note) node.note = step.note;

  if (!step.title.trim()) {
    ctx.problems.push({ nodeId: id, message: 'Thiếu tiêu đề (title).' });
  }
  if (!step.does?.trim()) {
    ctx.problems.push({ nodeId: id, message: `Bước "${step.title}" thiếu mô tả "does" (bước này làm gì).` });
  } else if (step.does.length > DOES_MAX_LENGTH) {
    ctx.problems.push({
      nodeId: id,
      message: `Mô tả "does" của "${step.title}" dài ${step.does.length} ký tự (tối đa ${DOES_MAX_LENGTH}); chuyển chi tiết sang "how".`
    });
  }
  if (step.how?.some((line) => !line.trim())) {
    ctx.problems.push({ nodeId: id, message: `Bước "${step.title}" có ý "how" rỗng.` });
  }

  if (step.file) {
    const source = readCached(ctx, step.file);
    if (source === null) {
      ctx.problems.push({ nodeId: id, message: `Không tìm thấy file "${step.file}".` });
    } else {
      const description = readFileDescription(source);
      if (description) {
        ctx.descriptions.set(step.file, description);
      } else {
        ctx.problems.push({
          nodeId: id,
          message: `File "${step.file}" thiếu dòng "// Tác dụng:" ở đầu file.`
        });
      }
      for (const symbol of step.symbols ?? []) {
        if (!hasSymbolDeclaration(source, symbol)) {
          ctx.problems.push({
            nodeId: id,
            message: `Không thấy khai báo "${symbol}" trong "${step.file}".`
          });
        }
      }
      if (step.endpoint && !hasRouteDeclaration(source, step.endpoint.method, step.endpoint.path)) {
        ctx.problems.push({
          nodeId: id,
          message: `Không thấy "router.${step.endpoint.method.toLowerCase()}('${step.endpoint.path}'" trong "${step.file}".`
        });
      }
    }
  } else if (step.symbols?.length || step.endpoint) {
    ctx.problems.push({ nodeId: id, message: 'Có symbols/endpoint nhưng không có file.' });
  }

  node.children = (step.children ?? []).map((child, index) =>
    buildNode(child, `${id}.${index}`, ctx)
  );
  return node;
};

const countNodes = (nodes: ProjectMapNode[]): number =>
  nodes.reduce((total, node) => total + 1 + countNodes(node.children), 0);

/** Dựng sơ đồ hoàn chỉnh từ danh sách luồng. Không ném lỗi: mọi sai lệch nằm trong `problems`. */
export const buildProjectMap = (
  specs: FeatureFlowSpec[],
  readFile: ReadSourceFile
): BuildProjectMapResult => {
  const ctx: BuildContext = {
    readFile,
    problems: [],
    descriptions: new Map(),
    sourceCache: new Map()
  };
  const seenIds = new Set<string>();

  const features: ProjectMapFeature[] = specs.map((spec) => {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(spec.id)) {
      ctx.problems.push({ nodeId: spec.id, message: 'Mã chức năng phải viết kebab-case.' });
    }
    if (seenIds.has(spec.id)) {
      ctx.problems.push({ nodeId: spec.id, message: 'Mã chức năng bị trùng.' });
    }
    seenIds.add(spec.id);
    if (!FEATURE_GROUPS.includes(spec.group)) {
      ctx.problems.push({ nodeId: spec.id, message: `Nhóm "${spec.group}" không hợp lệ.` });
    }
    if (spec.children.length === 0) {
      ctx.problems.push({ nodeId: spec.id, message: 'Chức năng chưa có bước nào.' });
    }

    const children = spec.children.map((child, index) =>
      buildNode(child, `${spec.id}.${index}`, ctx)
    );
    return {
      id: spec.id,
      title: spec.title,
      group: spec.group,
      summary: spec.summary,
      nodeCount: countNodes(children),
      children
    };
  });

  return {
    map: {
      schemaVersion: 2,
      stats: {
        features: features.length,
        nodes: features.reduce((total, feature) => total + feature.nodeCount, 0),
        files: ctx.descriptions.size
      },
      features,
      // Sắp xếp theo đường dẫn để file JSON sinh ra ổn định, diff gọn.
      fileDescriptions: Object.fromEntries([...ctx.descriptions].sort(([a], [b]) => a.localeCompare(b)))
    },
    problems: ctx.problems
  };
};
