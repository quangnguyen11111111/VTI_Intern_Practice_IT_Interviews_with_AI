// Tác dụng: Danh sách alias kỹ năng "mơ hồ" (trùng từ tiếng Anh thường hoặc từ tiếng Việt bỏ dấu) và quy tắc
//   ngữ cảnh: alias mơ hồ nằm giữa một câu chỉ được tính là kỹ năng khi có từ ngữ cảnh gần đó (F-02).
/*
 * ĐỌC THEO LUỒNG (F-02, 26/11/2026)
 * SkillNormalizer.match (bước n-gram) và SkillNormalizer.findAllExact gọi `ambiguousHitAllowed` cho mỗi lần một
 * alias một từ trong danh sách dưới đây xuất hiện BÊN TRONG một cụm dài hơn nó.
 * - Alias đứng một mình (cả đoạn / cả mục danh sách chỉ là "Go", "Spring", "REST") luôn được tính: đó là cách
 *   CV / JD ghi kỹ năng ("Languages: Go, Python").
 * - Nằm trong câu ("I go to the office", "em bị lỗi", "nâng cấp hệ thống") thì phải có từ ngữ cảnh trong khoảng
 *   ±CONTEXT_WINDOW từ: từ riêng của alias ("goroutine", "boot", "api"...) hoặc, với alias KHÔNG trùng tiếng Việt,
 *   từ ngữ cảnh chung ("experience", "ngôn ngữ", "framework"...).
 * Thêm alias mơ hồ mới: thêm một dòng vào AMBIGUOUS_ALIASES (alias đã chuẩn hoá: chữ thường, không dấu).
 */

// Số từ mỗi bên của alias được xét làm ngữ cảnh.
export const CONTEXT_WINDOW = 3;

// Từ ngữ cảnh chung: cho biết câu đang nói về công nghệ / kỹ năng (đã chuẩn hoá như SkillNormalizer.normalize).
const GENERIC_CONTEXT = [
  'language',
  'languages',
  'ngon ngu',
  'lap trinh',
  'programming',
  'framework',
  'frameworks',
  'library',
  'thu vien',
  'experience',
  'kinh nghiem',
  'proficient',
  'thanh thao',
  'skills',
  'ky nang',
  'tech stack',
  'cong nghe',
];

interface AmbiguousAlias {
  // Từ / cụm từ ngữ cảnh riêng của alias này.
  context: string[];
  // true = alias trùng một từ tiếng Việt rất phổ biến khi bỏ dấu ("bị", "cấp", "lựa", "gõ"): chỉ chấp nhận
  // ngữ cảnh riêng, không chấp nhận ngữ cảnh chung (vd "kỹ năng bị hạn chế" không phải Business Intelligence).
  vietnameseCollision?: boolean;
}

export const AMBIGUOUS_ALIASES: Record<string, AmbiguousAlias> = {
  // Tiếng Việt bỏ dấu: "gõ code", "bị lỗi", "nâng cấp", "lựa chọn". `go` không đánh dấu vietnameseCollision vì
  // cần ngữ cảnh chung cho "ngôn ngữ Go" / "experience with Go", và "gõ" hầu như không đi cùng các từ đó.
  go: { context: ['goroutine', 'goroutines', 'gin', 'fiber', 'backend', 'service', 'services', 'microservice', 'microservices', 'concurrency'] },
  bi: { context: ['power', 'powerbi', 'dashboard', 'dashboards', 'tableau', 'intelligence', 'data warehouse', 'etl'], vietnameseCollision: true },
  cap: { context: ['theorem', 'dinh ly', 'consistency', 'availability', 'partition'], vietnameseCollision: true },
  lua: { context: ['script', 'scripting', 'nginx', 'redis', 'luajit', 'roblox'], vietnameseCollision: true },
  // Từ tiếng Anh thường.
  node: { context: ['js', 'npm', 'npx', 'runtime', 'server', 'backend', 'nodemon', 'express', 'v8'] },
  rest: { context: ['api', 'apis', 'endpoint', 'endpoints', 'http', 'https', 'json', 'crud', 'client'] },
  express: { context: ['js', 'node', 'nodejs', 'node.js', 'middleware', 'middlewares', 'router', 'routing', 'route', 'routes', 'server', 'backend'] },
  spring: { context: ['boot', 'java', 'mvc', 'bean', 'beans', 'jpa', 'hibernate', 'security', 'backend'] },
  swift: { context: ['ios', 'xcode', 'swiftui', 'uikit', 'apple'] },
  oracle: { context: ['database', 'db', 'sql', 'plsql', 'csdl', 'table', 'tables', 'query', 'schema'] },
  next: { context: ['js', 'react', 'ssr', 'vercel', 'app router'] },
  nest: { context: ['js', 'node', 'nodejs', 'typescript', 'controller', 'controllers', 'backend', 'decorator'] },
  rails: { context: ['ruby', 'activerecord', 'backend'] },
  remix: { context: ['js', 'react', 'loader', 'loaders'] },
  jest: { context: ['test', 'tests', 'testing', 'unit', 'mock', 'mocks', 'spec', 'snapshot'] },
  mocha: { context: ['chai', 'test', 'tests', 'testing', 'unit'] },
  torch: { context: ['python', 'tensor', 'tensors', 'model', 'deep learning', 'cuda'] },
  solid: { context: ['principle', 'principles', 'nguyen tac', 'oop', 'srp', 'design'] },
  rust: { context: ['cargo', 'ownership', 'borrow', 'tokio', 'crate', 'crates'] },
  ruby: { context: ['rails', 'gem', 'gems', 'bundler'] },
  dart: { context: ['flutter'] },
  acid: { context: ['transaction', 'transactions', 'giao dich', 'database', 'db', 'sql', 'isolation'] },
  elastic: { context: ['search', 'kibana', 'logstash', 'index', 'cluster'] },
  sonar: { context: ['qube', 'scan', 'quality gate', 'code smell'] },
  burp: { context: ['suite', 'proxy', 'pentest', 'security'] },
  pairing: { context: ['pair', 'programming', 'lap trinh'] },
  hooks: { context: ['react', 'usestate', 'useeffect', 'component', 'components'] },
  koa: { context: ['js', 'node', 'middleware'] },
};

export function isAmbiguousAlias(alias: string): boolean {
  return Object.prototype.hasOwnProperty.call(AMBIGUOUS_ALIASES, alias);
}

// tokens: các từ đã chuẩn hoá của cụm; alias nằm ở tokens[start .. start+length-1].
export function ambiguousHitAllowed(tokens: string[], start: number, length: number): boolean {
  const alias = tokens.slice(start, start + length).join(' ');
  const rule = AMBIGUOUS_ALIASES[alias];
  if (!rule) return true;
  // Đứng một mình (cả cụm chỉ là alias) → đây là tên kỹ năng được ghi trong danh sách.
  if (tokens.length === length) return true;
  const before = tokens.slice(Math.max(0, start - CONTEXT_WINDOW), start);
  const after = tokens.slice(start + length, start + length + CONTEXT_WINDOW);
  const window = ` ${[...before, ...after].join(' ')} `;
  const contexts = rule.vietnameseCollision ? rule.context : [...rule.context, ...GENERIC_CONTEXT];
  return contexts.some((word) => window.includes(` ${word} `));
}
