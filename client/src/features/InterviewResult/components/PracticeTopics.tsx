// Tác dụng: Mục "Luyện chủ đề yếu" trên trang kết quả (4.4): tải các kỹ năng làm kém của phiên, nút "Luyện chủ đề này"
//   tạo phiên mới tập trung vào kỹ năng đó; chủ đề chưa đủ câu trong kho thì gợi ý chủ đề gần.
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { interviewApi, type PracticeTopicsResult } from '../../../services/api/interviewApi';
import { localizeThrownError } from '../../../i18n/errorMessages';

interface Props {
  sessionId: string;
  language: 'vi' | 'en';
}

const text = {
  vi: {
    title: 'Luyện chủ đề yếu',
    intro: 'Các chủ đề bạn làm chưa tốt trong buổi này. Phiên luyện mới sẽ ưu tiên câu hỏi thuộc chủ đề đã chọn.',
    practice: 'Luyện chủ đề này',
    score: (s: number, n: number) => `Điểm TB ${s}/10 · ${n} câu`,
    notEnough: (n: number) => `Ngân hàng mới có ${n} câu cho chủ đề này, chưa đủ để luyện riêng.`,
    nearby: 'Chủ đề gần có thể luyện:',
    none: 'Chưa có chủ đề gần nào đủ câu.',
    failed: 'Không tạo được phiên luyện. Vui lòng thử lại.',
  },
  en: {
    title: 'Practice weak topics',
    intro: 'Topics you struggled with in this session. A new practice session will prioritise questions on the chosen topic.',
    practice: 'Practice this topic',
    score: (s: number, n: number) => `Avg ${s}/10 · ${n} question(s)`,
    notEnough: (n: number) => `The bank has only ${n} question(s) for this topic, not enough for a focused session.`,
    nearby: 'Nearby topics you can practise:',
    none: 'No nearby topic has enough questions yet.',
    failed: 'Could not start the practice session. Please try again.',
  },
};

export const PracticeTopics: React.FC<Props> = ({ sessionId, language }) => {
  const navigate = useNavigate();
  const [data, setData] = useState<PracticeTopicsResult | null>(null);
  const [busySkill, setBusySkill] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const t = text[language];

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => interviewApi.fetchPracticeTopics(sessionId))
      .then((result) => {
        if (active) setData(result);
      })
      // Khong lay duoc goi y thi an muc nay, khong lam hong trang ket qua.
      .catch(() => {
        if (active) setData(null);
      });
    return () => {
      active = false;
    };
  }, [sessionId]);

  if (!data || data.topics.length === 0 || !data.setup.jobPosition || !data.setup.level) return null;
  const { setup } = data;

  const start = async (skillId: string) => {
    setBusySkill(skillId);
    setError(null);
    try {
      const created = await interviewApi.setupInterview({
        jobPosition: setup.jobPosition!,
        level: setup.level!,
        techStacks: setup.techStacks,
        ...(setup.language ? { language: setup.language } : {}),
        ...(setup.secondsPerQuestion ? { secondsPerQuestion: setup.secondsPerQuestion } : {}),
        focusSkillIds: [skillId],
      });
      const id = (created as { _id?: string; id?: string })._id ?? (created as { id?: string }).id;
      if (!id) throw new Error(t.failed);
      navigate(`/interview/${id}`);
    } catch (err) {
      setError(localizeThrownError(err, language) ?? t.failed);
      setBusySkill(null);
    }
  };

  const name = (n: { en: string; vi: string }) => n[language] || n.en;
  const button = (skillId: string, label: string, testId: string) => (
    <button
      type="button"
      data-testid={testId}
      disabled={busySkill !== null}
      onClick={() => void start(skillId)}
      className="px-4 py-2 rounded-xl bg-primary-600 text-white text-sm font-semibold disabled:opacity-60"
    >
      {label}
    </button>
  );

  return (
    <section data-testid="practice-topics" className="bg-surface rounded-3xl p-6 shadow-sm border border-line space-y-4">
      <div>
        <h3 className="text-xl font-bold text-fg">{t.title}</h3>
        <p className="text-sm text-fg-muted">{t.intro}</p>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <ul className="space-y-3">
        {data.topics.map((topic) => (
          <li key={topic.skillId} data-testid="practice-topic" className="rounded-2xl border border-line p-4 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-fg">{name(topic.name)}</p>
                <p className="text-xs text-fg-subtle">{t.score(topic.averageScore, topic.questionCount)}</p>
              </div>
              {topic.practiceable && button(topic.skillId, t.practice, 'practice-start')}
            </div>
            {!topic.practiceable && (
              <div className="text-sm text-fg-soft space-y-2">
                <p>{t.notEnough(topic.availableQuestions)}</p>
                {topic.alternatives.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span>{t.nearby}</span>
                    {topic.alternatives.map((alt) => (
                      <React.Fragment key={alt.skillId}>{button(alt.skillId, name(alt.name), 'practice-alternative')}</React.Fragment>
                    ))}
                  </div>
                ) : (
                  <p className="text-fg-subtle">{t.none}</p>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};
