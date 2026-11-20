// Tác dụng: Sinh ≥ 150 câu hỏi PUBLISHED theo template: 3 role × 3 level × 5 stack.
import Role from '../models/role.model';
import Level from '../models/level.model';
import Technology from '../models/technology.model';
import SkillNode from '../models/skill-node.model';
import QuestionBankItem, { IExpectedKeyPoint, IQuestionFollowUp, QuestionBankItemType } from '../models/question-bank-item.model';

// P2-16: template-driven generator for >= 150 PUBLISHED, already-reviewed questions
// across 3 roles x 3 levels x 5 tech stacks (Frontend / Backend / Tester x Fresher / Junior /
// Senior, per the instructor-approved scope in docs/pham-vi-du-an.md). Each concept below
// produces one FRESHER, one JUNIOR and one SENIOR variant (10 concepts x 3 tiers x 5 techs = 150 items),
// plus a handful of role/level-agnostic DISCOVERY openers (P2-17 / P4 opening phase).
// v2.1: every PUBLISHED item carries exactly 2 followUps so the "follow-up 0 token"
// path in P4 always has a candidate to serve instead of falling back to a paid AI probe.

type Tier = 'FRESHER' | 'JUNIOR' | 'SENIOR';

interface Concept {
  en: string;
  vi: string;
}

interface TechDefinition {
  code: string;
  roleCodes: string[];
  labelEn: string;
  labelVi: string;
  concepts: Concept[];
}

// Noi " trong <cong nghe>" vao khai niem, tru khi khai niem da nhac ten cong nghe
// (vd "cac phase cua event loop trong Node.js" -> khong them "trong Node.js" lan nua).
export function withTech(concept: string, label: string, joiner: 'trong' | 'in'): string {
  return concept.toLowerCase().includes(label.toLowerCase()) ? concept : `${concept} ${joiner} ${label}`;
}

const TECHS: TechDefinition[] = [
  {
    code: 'REACT',
    roleCodes: ['FRONTEND_DEVELOPER'],
    labelEn: 'React',
    labelVi: 'React',
    concepts: [
      { en: 'the virtual DOM and reconciliation', vi: 'virtual DOM và quá trình reconciliation' },
      { en: "the useEffect hook's dependency array and cleanup function", vi: 'dependency array và cleanup function của useEffect' },
      { en: 'controlled vs uncontrolled form inputs', vi: 'controlled và uncontrolled form input' },
      { en: 'component re-render causes and React.memo', vi: 'nguyên nhân re-render và React.memo' },
      { en: 'the useState hook and functional state updates', vi: 'useState hook và cập nhật state theo kiểu functional' },
      { en: 'the Context API and prop drilling', vi: 'Context API và vấn đề prop drilling' },
      { en: 'code splitting with React.lazy and Suspense', vi: 'code splitting với React.lazy và Suspense' },
      { en: 'custom hooks for reusable logic', vi: 'custom hook để tái sử dụng logic' },
      { en: 'the key prop in list rendering', vi: 'prop key khi render danh sách' },
      { en: 'client-side routing with React Router', vi: 'định tuyến phía client với React Router' },
    ],
  },
  {
    code: 'NODEJS',
    roleCodes: ['BACKEND_DEVELOPER'],
    labelEn: 'Node.js',
    labelVi: 'Node.js',
    concepts: [
      { en: 'the Node.js event loop phases', vi: 'các phase của event loop trong Node.js' },
      { en: 'handling backpressure with Node.js streams', vi: 'xử lý backpressure với stream trong Node.js' },
      { en: 'the difference between process.nextTick and setImmediate', vi: 'khác biệt giữa process.nextTick và setImmediate' },
      { en: 'clustering a Node.js app across CPU cores', vi: 'cluster hóa ứng dụng Node.js trên nhiều CPU core' },
      { en: 'handling unhandled promise rejections', vi: 'xử lý unhandled promise rejection' },
      { en: 'the libuv thread pool and blocking I/O', vi: 'thread pool libuv và I/O blocking' },
      { en: 'middleware chaining in Express.js', vi: 'chuỗi middleware trong Express.js' },
      { en: 'memory leaks caused by event listeners', vi: 'rò bộ nhớ do event listener' },
      { en: 'gracefully shutting down a Node.js server', vi: 'tắt (shutdown) ứng dụng Node.js một cách an toàn' },
      { en: 'rate limiting an API endpoint', vi: 'giới hạn tốc độ (rate limiting) cho API endpoint' },
    ],
  },
  {
    code: 'POSTGRESQL',
    roleCodes: ['BACKEND_DEVELOPER'],
    labelEn: 'PostgreSQL',
    labelVi: 'PostgreSQL',
    concepts: [
      { en: 'B-tree index selectivity and the query planner', vi: 'độ chọn lọc của B-tree index và query planner' },
      { en: 'transaction isolation levels', vi: 'các mức isolation của transaction' },
      { en: 'the difference between a LEFT JOIN and an INNER JOIN', vi: 'khác biệt giữa LEFT JOIN và INNER JOIN' },
      { en: 'connection pooling', vi: 'connection pooling' },
      { en: 'the N+1 query problem', vi: 'vấn đề N+1 query' },
      { en: 'normalization vs denormalization tradeoffs', vi: 'đánh đổi giữa chuẩn hóa và phi chuẩn hóa dữ liệu' },
      { en: 'row-level locking and deadlocks', vi: 'row-level locking và deadlock' },
      { en: 'reading an EXPLAIN ANALYZE plan for a slow query', vi: 'đọc kết quả EXPLAIN ANALYZE cho một truy vấn chậm' },
      { en: 'partitioning a large table', vi: 'partition một bảng lớn' },
      { en: 'replication and failover', vi: 'replication và failover' },
    ],
  },
  {
    code: 'SELENIUM',
    roleCodes: ['QA_ENGINEER'],
    labelEn: 'Selenium',
    labelVi: 'Selenium',
    concepts: [
      { en: 'explicit waits vs implicit waits in WebDriver', vi: 'explicit wait và implicit wait trong WebDriver' },
      { en: 'the Page Object Model design pattern', vi: 'mẫu thiết kế Page Object Model' },
      { en: 'writing resilient element locators (CSS vs XPath)', vi: 'viết locator bền vững (CSS so với XPath)' },
      { en: 'diagnosing and fixing flaky UI tests', vi: 'chẩn đoán và sửa test UI không ổn định (flaky)' },
      { en: 'running cross-browser tests on a Selenium Grid', vi: 'chạy test đa trình duyệt trên Selenium Grid' },
      { en: 'handling dynamic, AJAX-driven page elements', vi: 'xử lý phần tử trang động do AJAX tải' },
      { en: 'data-driven testing with external test data', vi: 'data-driven testing với dữ liệu test bên ngoài' },
      { en: 'running Selenium tests headless in a CI pipeline', vi: 'chạy test Selenium ở chế độ headless trong pipeline CI' },
      { en: 'handling browser alerts, iframes and multiple windows', vi: 'xử lý alert trình duyệt, iframe và nhiều cửa sổ' },
      { en: 'capturing screenshots and reports on test failure', vi: 'chụp ảnh màn hình và báo cáo khi test thất bại' },
    ],
  },
  {
    code: 'CYPRESS',
    roleCodes: ['QA_ENGINEER'],
    labelEn: 'Cypress',
    labelVi: 'Cypress',
    concepts: [
      { en: "Cypress's automatic retry-ability and built-in waiting", vi: 'cơ chế tự động retry và chờ sẵn có của Cypress' },
      { en: 'how running inside the browser changes Cypress test design versus Selenium', vi: 'việc chạy ngay trong trình duyệt ảnh hưởng ra sao đến thiết kế test của Cypress so với Selenium' },
      { en: 'intercepting and stubbing network requests with cy.intercept', vi: 'chặn và giả lập (stub) network request bằng cy.intercept' },
      { en: 'writing custom commands for reusable test steps', vi: 'viết custom command để tái sử dụng bước test' },
      { en: 'managing authentication state across test runs', vi: 'quản lý trạng thái đăng nhập xuyên suốt các lần chạy test' },
      { en: 'using fixtures to manage test data', vi: 'dùng fixture để quản lý dữ liệu test' },
      { en: 'testing single-page applications and client-side routing', vi: 'test ứng dụng single-page và định tuyến phía client' },
      { en: 'avoiding flaky tests by removing arbitrary cy.wait(ms) calls', vi: 'tránh test không ổn định bằng cách bỏ cy.wait(ms) tùy tiện' },
      { en: 'component testing versus end-to-end testing in Cypress', vi: 'component testing so với end-to-end testing trong Cypress' },
      { en: 'integrating Cypress into a CI/CD pipeline', vi: 'tích hợp Cypress vào pipeline CI/CD' },
    ],
  },
];

interface GeneratedQuestion {
  code: string;
  content: { en: string; vi: string };
  type: QuestionBankItemType;
  difficulty: 1 | 2 | 3 | 4 | 5;
  estimatedSeconds: number;
  expectedKeyPoints: IExpectedKeyPoint[];
  followUps: IQuestionFollowUp[];
  modelAnswer: { en: string; vi: string };
  techCode: string | null;
}

function keyPoints(definitionEn: string, definitionVi: string, aliasesEn: string[]): IExpectedKeyPoint[] {
  return [
    {
      id: 'KP-1',
      label: { en: definitionEn, vi: definitionVi },
      weight: 0.6,
      required: true,
      aliases: aliasesEn,
      skillId: null,
    },
    {
      id: 'KP-2',
      label: { en: 'Concrete, realistic example or tradeoff', vi: 'Ví dụ hoặc đánh đổi cụ thể, thực tế' },
      weight: 0.4,
      required: false,
      aliases: ['example', 'tradeoff', 'vi du', 'danh doi'],
      skillId: null,
    },
  ];
}

function followUps(tier: Tier, concept: Concept): IQuestionFollowUp[] {
  if (tier === 'FRESHER') {
    return [
      {
        whenCoverageBelow: 0.5,
        questionRef: null,
        text: {
          en: `Why does ${concept.en} matter in everyday development?`,
          vi: `Vì sao ${concept.vi} lại quan trọng trong công việc hàng ngày?`,
        },
      },
      {
        whenCoverageBelow: 0.3,
        questionRef: null,
        text: {
          en: `What is a common mistake developers make with ${concept.en}?`,
          vi: `Lỗi phổ biến khi làm việc với ${concept.vi} là gì?`,
        },
      },
    ];
  }
  if (tier === 'JUNIOR') {
    return [
      {
        whenCoverageBelow: 0.5,
        questionRef: null,
        text: {
          en: `How would you measure the impact of this choice once it is in production?`,
          vi: `Bạn sẽ đo lường tác động của lựa chọn này ra sao khi đã chạy ở production?`,
        },
      },
      {
        whenCoverageBelow: 0.3,
        questionRef: null,
        text: {
          en: `What would change in your approach if traffic grew 10x?`,
          vi: `Cách làm của bạn sẽ thay đổi thế nào nếu lưu lượng tăng gấp 10 lần?`,
        },
      },
    ];
  }
  return [
    {
      whenCoverageBelow: 0.5,
      questionRef: null,
      text: {
        en: `What would you monitor to detect this failing in production?`,
        vi: `Bạn sẽ theo dõi (monitor) chỉ số gì để phát hiện vấn đề này khi chạy ở production?`,
      },
    },
    {
      whenCoverageBelow: 0.3,
      questionRef: null,
      text: {
        en: `How would you roll back safely if this change caused an incident?`,
        vi: `Bạn sẽ rollback an toàn như thế nào nếu thay đổi này gây ra sự cố?`,
      },
    },
  ];
}

export function buildVariant(tech: TechDefinition, concept: Concept, conceptIndex: number, tier: Tier): GeneratedQuestion {
  const code = `Q-${tech.code}-${tier}-${String(conceptIndex + 1).padStart(2, '0')}`;
  const aliases = [concept.en.toLowerCase(), ...concept.en.toLowerCase().split(' ').filter((w) => w.length > 3)].slice(0, 6);

  if (tier === 'FRESHER') {
    const difficulty = (conceptIndex % 2 === 0 ? 1 : 2) as 1 | 2;
    return {
      code,
      content: {
        en: `What is ${withTech(concept.en, tech.labelEn, 'in')}? Explain it with a simple example.`,
        vi: `${capitalize(withTech(concept.vi, tech.labelVi, 'trong'))} là gì? Hãy giải thích bằng một ví dụ đơn giản.`,
      },
      type: 'THEORY',
      difficulty,
      estimatedSeconds: 120 + difficulty * 30,
      expectedKeyPoints: keyPoints(`Correct, precise definition of ${concept.en}`, `Định nghĩa đúng, chính xác về ${concept.vi}`, aliases),
      followUps: followUps(tier, concept),
      modelAnswer: {
        en: `In ${tech.labelEn}, ${concept.en} is a fundamental concept a developer needs to reason about correctly. A good answer explains what it is, why ${tech.labelEn} is designed this way, and walks through one concrete example showing the behaviour in practice, including the most common pitfall to avoid.`,
        vi: `Trong ${tech.labelVi}, ${concept.vi} là một khái niệm nền tảng mà lập trình viên cần hiểu đúng. Câu trả lời tốt cần nêu rõ khái niệm, lý do ${tech.labelVi} thiết kế như vậy, và đi qua một ví dụ cụ thể minh họa hành vi thực tế, kèm lỗi thường gặp cần tránh.`,
      },
      techCode: tech.code,
    };
  }

  if (tier === 'JUNIOR') {
    const difficulty = ([2, 3, 4][conceptIndex % 3]) as 2 | 3 | 4;
    return {
      code,
      content: {
        en: `Compare two approaches to ${withTech(concept.en, tech.labelEn, 'in')}, and explain when you would pick each one in a real project.`,
        vi: `So sánh hai cách xử lý ${withTech(concept.vi, tech.labelVi, 'trong')}, và giải thích khi nào bạn chọn cách nào trong một dự án thực tế.`,
      },
      type: 'PRACTICAL',
      difficulty,
      estimatedSeconds: 180 + difficulty * 30,
      expectedKeyPoints: keyPoints(
        `Correctly contrasts at least two approaches to ${concept.en}`,
        `So sánh đúng ít nhất hai cách xử lý ${concept.vi}`,
        aliases
      ),
      followUps: followUps(tier, concept),
      modelAnswer: {
        en: `A strong answer names two realistic approaches to ${withTech(concept.en, tech.labelEn, 'in')}, explains the operational tradeoff between them (performance, complexity, or risk), and gives a clear rule of thumb for choosing one over the other depending on team size, traffic, or data volume.`,
        vi: `Câu trả lời tốt cần nêu được hai cách xử lý thực tế cho ${withTech(concept.vi, tech.labelVi, 'trong')}, giải thích đánh đổi vận hành giữa chúng (hiệu năng, độ phức tạp hoặc rủi ro), và đưa ra tiêu chí rõ ràng để chọn cách phù hợp theo quy mô team, lưu lượng hoặc khối lượng dữ liệu.`,
      },
      techCode: tech.code,
    };
  }

  const difficulty = (conceptIndex % 2 === 0 ? 4 : 5) as 4 | 5;
  const type: QuestionBankItemType = conceptIndex % 2 === 0 ? 'SYSTEM_DESIGN' : 'SCENARIO';
  return {
    code,
    content: {
      en: `Design how you would handle ${withTech(concept.en, tech.labelEn, 'in')} for a high-traffic production system. Walk through the tradeoffs you would make.`,
      vi: `Thiết kế cách bạn xử lý ${withTech(concept.vi, tech.labelVi, 'trong')} cho một hệ thống production có lưu lượng lớn. Trình bày các đánh đổi bạn sẽ chấp nhận.`,
    },
    type,
    difficulty,
    estimatedSeconds: 240 + difficulty * 30,
    expectedKeyPoints: keyPoints(
      `Architecture-level reasoning about ${concept.en} under real production constraints`,
      `Lập luận ở mức kiến trúc về ${concept.vi} dưới các ràng buộc production thực tế`,
      aliases
    ),
    followUps: followUps(tier, concept),
    modelAnswer: {
      en: `A senior-level answer frames ${concept.en} as a system design problem: it states the production constraints (scale, latency, failure modes), proposes a concrete design for ${tech.labelEn}, and explicitly names the tradeoffs accepted (cost vs. resilience, simplicity vs. flexibility) along with how the design degrades gracefully under failure.`,
      vi: `Câu trả lời ở mức senior cần đặt ${concept.vi} như một bài toán thiết kế hệ thống: nêu rõ ràng buộc production (quy mô, độ trễ, các dạng lỗi), đề xuất thiết kế cụ thể cho ${tech.labelVi}, và nêu rõ đánh đổi đã chấp nhận (chi phí và độ bền, đơn giản và linh hoạt) cùng cách hệ thống suy giảm nhẹ nhàng khi gặp lỗi.`,
    },
    techCode: tech.code,
  };
}

function capitalize(value: string): string {
  return value.length === 0 ? value : value[0].toUpperCase() + value.slice(1);
}

const DISCOVERY_QUESTIONS: Array<{ en: string; vi: string }> = [
  {
    en: "Tell me about a recent project you're proud of and your specific role in it.",
    vi: 'Hãy kể về một dự án gần đây bạn tự hào và vai trò cụ thể của bạn trong đó.',
  },
  {
    en: 'Walk me through your resume — which experience is most relevant to this role?',
    vi: 'Hãy trình bày qua CV của bạn — kinh nghiệm nào liên quan nhất tới vị trí này?',
  },
  {
    en: "What's a technical decision you made recently that you'd make differently today?",
    vi: 'Một quyết định kỹ thuật gần đây mà hôm nay bạn sẽ làm khác đi là gì?',
  },
  {
    en: 'Describe a time you had to learn a new technology quickly for a project.',
    vi: 'Hãy kể về lần bạn phải học một công nghệ mới thật nhanh để phục vụ dự án.',
  },
  {
    en: "What part of this job description excites you the most, and why?",
    vi: 'Phần nào trong bản mô tả công việc này khiến bạn hứng thú nhất, và vì sao?',
  },
  {
    en: 'Tell me about a disagreement with a teammate and how you resolved it.',
    vi: 'Hãy kể về một lần bất đồng với đồng nghiệp và cách bạn giải quyết.',
  },
  {
    en: "What's the most challenging bug you've debugged recently?",
    vi: 'Lỗi (bug) khó nhất bạn từng debug gần đây là gì?',
  },
  {
    en: "How do you usually approach estimating a task you've never done before?",
    vi: 'Bạn thường ước lượng thời gian cho một việc chưa từng làm trước đó như thế nào?',
  },
  {
    en: "What do you do when you're blocked waiting on another team?",
    vi: 'Bạn làm gì khi bị chặn tiến độ do phải chờ một team khác?',
  },
  {
    en: 'Where do you want your technical skills to be in two years?',
    vi: 'Bạn muốn kỹ năng kỹ thuật của mình đạt đến đâu trong hai năm tới?',
  },
];

// Dung trong test va script sua noi dung cau da seed.
export const QUESTION_BANK_TECHS = TECHS;

export const seedQuestionBank = async () => {
  console.log('🔄 Đang seed dữ liệu QuestionBankItem...');

  const existing = await QuestionBankItem.countDocuments({ source: 'CURATED' });
  if (existing > 0) {
    console.log('ℹ️  QuestionBankItem CURATED đã tồn tại, bỏ qua seed.');
    return;
  }

  const [roles, levels, technologies, skillNodes] = await Promise.all([
    Role.find({}),
    Level.find({}),
    Technology.find({}),
    SkillNode.find({}),
  ]);
  const roleIdByCode = new Map(roles.map((r) => [r.code, r._id]));
  const levelIdByCode = new Map(levels.map((l) => [l.code, l._id]));
  const technologyIdByCode = new Map(technologies.map((t) => [t.code, t._id]));
  const skillIdByCode = new Map(skillNodes.map((s) => [s.code, s._id]));

  const allRoleIds = ['FRONTEND_DEVELOPER', 'BACKEND_DEVELOPER', 'QA_ENGINEER']
    .map((code) => roleIdByCode.get(code))
    .filter(Boolean);
  const allLevelIds = ['FRESHER', 'JUNIOR', 'SENIOR'].map((code) => levelIdByCode.get(code)).filter(Boolean);

  const docs: Record<string, unknown>[] = [];

  for (const tech of TECHS) {
    const roleIds = tech.roleCodes.map((code) => roleIdByCode.get(code)).filter(Boolean);
    const technologyId = technologyIdByCode.get(tech.code);
    const skillId = skillIdByCode.get(tech.code);
    if (roleIds.length === 0 || !technologyId) {
      console.warn(`⚠️  Bỏ qua tech ${tech.code}: thiếu role hoặc technology tương ứng trong DB`);
      continue;
    }

    (['FRESHER', 'JUNIOR', 'SENIOR'] as Tier[]).forEach((tier) => {
      const levelId = levelIdByCode.get(tier);
      if (!levelId) return;

      tech.concepts.forEach((concept, conceptIndex) => {
        const variant = buildVariant(tech, concept, conceptIndex, tier);
        const keyPointsWithSkill = variant.expectedKeyPoints.map((point) => ({
          ...point,
          skillId: skillId ?? null,
        }));

        docs.push({
          code: variant.code,
          content: variant.content,
          roleIds,
          levelIds: [levelId],
          technologyIds: [technologyId],
          skillIds: skillId ? [skillId] : [],
          difficulty: variant.difficulty,
          type: variant.type,
          estimatedSeconds: variant.estimatedSeconds,
          expectedKeyPoints: keyPointsWithSkill,
          followUps: variant.followUps,
          mcqOptions: [],
          modelAnswer: variant.modelAnswer,
          source: 'CURATED',
          status: 'PUBLISHED',
          reviewedAt: new Date(),
          version: 1,
        });
      });
    });
  }

  DISCOVERY_QUESTIONS.forEach((question, index) => {
    docs.push({
      code: `Q-DISCOVERY-${String(index + 1).padStart(2, '0')}`,
      content: { en: question.en, vi: question.vi },
      roleIds: allRoleIds,
      levelIds: allLevelIds,
      technologyIds: [],
      skillIds: [],
      difficulty: 1,
      type: 'DISCOVERY',
      estimatedSeconds: 90,
      expectedKeyPoints: [
        {
          id: 'KP-1',
          label: { en: 'Answers with a specific, concrete situation (not a generic statement)', vi: 'Trả lời bằng tình huống cụ thể, rõ ràng (không nói chung chung)' },
          weight: 0.6,
          required: true,
          aliases: ['specific', 'concrete', 'cu the'],
          skillId: null,
        },
        {
          id: 'KP-2',
          label: { en: 'Reflects on the outcome or lesson learned', vi: 'Có nhìn lại kết quả hoặc bài học rút ra' },
          weight: 0.4,
          required: false,
          aliases: ['lesson', 'outcome', 'bai hoc'],
          skillId: null,
        },
      ],
      followUps: [
        {
          whenCoverageBelow: 0.5,
          questionRef: null,
          text: { en: 'Can you be more specific about your own contribution versus the team\'s?', vi: 'Bạn có thể nói rõ hơn về phần đóng góp riêng của bạn so với cả team không?' },
        },
        {
          whenCoverageBelow: 0.3,
          questionRef: null,
          text: { en: 'What would you do differently if you faced that situation again?', vi: 'Nếu gặp lại tình huống đó, bạn sẽ làm khác đi điều gì?' },
        },
      ],
      mcqOptions: [],
      modelAnswer: {
        en: 'There is no single correct answer here — a strong response is specific (names a real project/situation), is honest about the candidate\'s own role versus the team\'s, and shows reflection on what was learned or would be done differently.',
        vi: 'Không có một đáp án đúng duy nhất — câu trả lời tốt cần cụ thể (nêu được dự án/tình huống thật), trung thực về vai trò của bản thân so với cả team, và thể hiện sự nhìn lại/rút kinh nghiệm.',
      },
      source: 'CURATED',
      status: 'PUBLISHED',
      reviewedAt: new Date(),
      version: 1,
    });
  });

  await QuestionBankItem.insertMany(docs, { ordered: false });
  console.log(`✅ Đã seed ${docs.length} QuestionBankItem (PUBLISHED, CURATED)`);
};
