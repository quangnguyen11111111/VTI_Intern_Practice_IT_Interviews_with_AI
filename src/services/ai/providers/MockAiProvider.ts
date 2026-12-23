// Tác dụng: IAiProvider giả dùng khi NODE_ENV=test.
import { injectable } from 'tsyringe';
import { AiDocumentKind, IAiProvider, InterviewSetupPayload, AnswerPayload } from '../../../domain/interview/types';
import { logger } from '../../../infrastructure/logging/logger';
import {
  DIMENSIONS,
  EvaluationContext,
  EvaluationQuestion,
  generationPrompt,
  evaluationPrompt,
  validateGeneration,
  validateEvaluation,
} from '../prompt-security';

const MOCK_PHASE_TYPE: Record<string, string> = {
  OPENING: 'DISCOVERY',
  CV_DEEP_DIVE: 'PROJECT',
  JD_TECHNICAL: 'PRACTICAL',
  SCENARIO: 'SCENARIO',
};

// Sinh du lieu ca nhan hoa gia hop le tu payload da delimit (chi dung cho dev/test).
function mockPersonalizedQuestions(userContent: string): unknown[] {
  let slots: { slot: number; phase: string; focus?: string }[] = [];
  try {
    const start = userContent.indexOf('\n');
    const end = userContent.lastIndexOf('\n</');
    slots = JSON.parse(userContent.slice(start + 1, end)).slots ?? [];
  } catch {
    slots = [];
  }
  return slots.map((s) => {
    const focus = s.focus ?? s.phase;
    return {
      slot: s.slot,
      type: MOCK_PHASE_TYPE[s.phase] ?? 'PRACTICAL',
      content: {
        en: `[Mock ${s.phase} #${s.slot}] Tell me about ${focus}.`,
        vi: `[Mock ${s.phase} #${s.slot}] Hãy chia sẻ về ${focus}.`,
      },
      contextLabel: { en: focus.slice(0, 80), vi: focus.slice(0, 80) },
      expectedKeyPoints: [
        { label: { en: 'Concrete example', vi: 'Ví dụ cụ thể' }, weight: 0.5 },
        { label: { en: 'Own role and result', vi: 'Vai trò bản thân và kết quả' }, weight: 0.5 },
      ],
    };
  });
}

@injectable()
export class MockAiProvider implements IAiProvider {
  async generateQuestions(setupData: InterviewSetupPayload) {
    generationPrompt(setupData);
    logger.info('ai.generating');
    const content = [
      { en: 'What is a variable?', vi: 'Biến là gì?' },
      { en: 'Explain closure in JavaScript.', vi: 'Giải thích closure trong JavaScript.' },
      { en: 'Compare let and const.', vi: 'So sánh let và const.' },
      { en: 'Explain the event loop.', vi: 'Giải thích event loop.' },
      { en: 'How does prototypal inheritance work?', vi: 'Kế thừa nguyên mẫu hoạt động như thế nào?' },
    ];
    const data = validateGeneration(content.map((text, index) => ({
      order: index + 1,
      difficulty: ['Easy', 'Medium', 'Medium', 'Hard', 'Hard'][index],
      category: 'Language fundamentals',
      content: text,
    })));
    return {
      data,
      audit: { promptTokenCount: 10, candidatesTokenCount: 50, totalTokenCount: 60 },
    };
  }

  async evaluateAnswers(questions: EvaluationQuestion[], answers: AnswerPayload[], context?: EvaluationContext) {
    const prompt = evaluationPrompt(questions, answers, context);
    logger.info('ai.evaluating');
    const data = validateEvaluation({
      evaluations: prompt.questions.map((question) => ({
        questionId: question.id,
        score: 8,
        feedback: {
          en: 'Explain the technical tradeoffs in more detail.',
          vi: 'Giải thích kỹ hơn về các đánh đổi kỹ thuật.',
        },
      })),
      overallScore: 8,
      dimensions: DIMENSIONS.map((name) => ({
        name,
        score: 8,
        reasoning: 'Demonstrates technical understanding.',
      })),
    }, prompt.questions, prompt.answers);
    return {
      data,
      audit: { promptTokenCount: 20, candidatesTokenCount: 100, totalTokenCount: 120 },
    };
  }

  async extractDocument(kind: AiDocumentKind, _systemInstruction = '', userContent = '') {
    if (kind === 'INTERVIEW_PROBE') {
      return {
        data: {
          content: {
            en: '[Mock probe] Could you give a concrete example and your own role in it?',
            vi: '[Mock probe] Bạn có thể đưa ví dụ cụ thể và vai trò của chính bạn trong đó không?',
          },
        },
        audit: { promptTokenCount: 12, candidatesTokenCount: 24, totalTokenCount: 36 },
      };
    }
    if (kind === 'INTERVIEW_CLARIFY') {
      return {
        data: {
          type: 'CLARIFY',
          reply: {
            en: '[Mock clarify] I am asking about your own approach here; answer with your understanding and state any assumptions.',
            vi: '[Mock clarify] Mình hỏi về cách bạn tự tiếp cận vấn đề này; bạn cứ trả lời theo hiểu biết và nêu giả định nếu cần.',
          },
        },
        audit: { promptTokenCount: 12, candidatesTokenCount: 30, totalTokenCount: 42 },
      };
    }
    if (kind === 'INTERVIEW_RELEVANCE') {
      // REDIRECT-1: mock khong doc noi dung -> luon coi la dung chu de (khong keo lai).
      return { data: { verdict: 'ON_TOPIC' }, audit: { promptTokenCount: 10, candidatesTokenCount: 4, totalTokenCount: 14 } };
    }
    if (kind === 'INTERVIEW_CLOSING') {
      // CLOSE-1: mock tra loi chung, khong co con so (qua hau kiem chong bia).
      return {
        data: {
          hasQuestion: true,
          reply: {
            en: '[Mock closing] Thanks for asking. The job description does not cover that, so it is a good one to ask the recruiter.',
            vi: '[Mock closing] Cảm ơn bạn đã hỏi. Mô tả công việc chưa nói về điều này, bạn nên hỏi nhà tuyển dụng nhé.',
          },
        },
        audit: { promptTokenCount: 20, candidatesTokenCount: 40, totalTokenCount: 60 },
      };
    }
    if (kind === 'FIT_JUDGE') {
      // FITJ-3: mock khong doc CV -> khong phan quyet nao, moi yeu cau dung cong thuc (test cu giu nguyen diem). Test can
      // phan quyet cu the thi tu tao provider (tests/fit/fit-requirement-judge.unit.test.ts).
      return { data: { verdicts: [] }, audit: { promptTokenCount: 30, candidatesTokenCount: 5, totalTokenCount: 35 } };
    }
    if (kind === 'INTERVIEW_PERSONALIZE') {
      return {
        data: mockPersonalizedQuestions(userContent),
        audit: { promptTokenCount: 30, candidatesTokenCount: 90, totalTokenCount: 120 },
      };
    }
    return {
      data: {},
      audit: { promptTokenCount: 5, candidatesTokenCount: 15, totalTokenCount: 20 },
    };
  }
}
