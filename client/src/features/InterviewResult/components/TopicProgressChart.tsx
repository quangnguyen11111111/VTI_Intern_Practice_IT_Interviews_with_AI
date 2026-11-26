// Tác dụng: Biểu đồ so điểm chủ đề giữa các lần luyện (4.4): trên trang kết quả của phiên "Luyện chủ đề này", mỗi chủ đề
//   trọng tâm có số nổi bật (điểm lần này, tăng / giảm so với lần trước) và biểu đồ cột điểm TB qua tối đa 5 lần gần nhất.
import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { interviewApi, type TopicProgress, type TopicProgressPoint } from '../../../services/api/interviewApi';

interface Props {
  sessionId: string;
  language: 'vi' | 'en';
}

// Mot chuoi du lieu -> mot mau (forest-500, da kiem tuong phan >= 3:1 tren nen trang). Chu dung mau chu cua giao dien.
const BAR_COLOR = '#2F855C';
const AXIS_TEXT = '#4A6658'; // fg-muted
const GRID = 'rgba(12, 52, 36, 0.1)'; // line

const text = {
  vi: {
    title: 'Tiến bộ theo chủ đề',
    intro: 'Điểm trung bình các câu thuộc chủ đề này qua những lần bạn được hỏi gần nhất (thang 10).',
    current: 'Lần này',
    first: 'Lần đầu luyện chủ đề này: chưa có lần trước để so.',
    delta: (d: number) => `${d > 0 ? '+' : ''}${d.toFixed(1)} so với lần trước`,
    same: 'Bằng lần trước',
    questions: (n: number) => `${n} câu`,
    practice: 'phiên luyện chủ đề',
    tableCaption: (name: string) => `Điểm chủ đề ${name} qua các lần`,
    date: 'Ngày',
    score: 'Điểm TB',
  },
  en: {
    title: 'Topic progress',
    intro: 'Average score of the questions on this topic across your most recent attempts (out of 10).',
    current: 'This time',
    first: 'First practice on this topic: nothing to compare yet.',
    delta: (d: number) => `${d > 0 ? '+' : ''}${d.toFixed(1)} vs last time`,
    same: 'Same as last time',
    questions: (n: number) => `${n} question(s)`,
    practice: 'topic practice session',
    tableCaption: (name: string) => `Scores for ${name} over time`,
    date: 'Date',
    score: 'Avg score',
  },
};

// dd/MM co dinh cho ca vi va en (Intl vi-VN cho ket qua khac nhau giua cac moi truong).
const shortDate = (value: string) => {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
};

interface ChartRow extends TopicProgressPoint {
  label: string;
}

const PointTooltip: React.FC<{ active?: boolean; payload?: Array<{ payload: ChartRow }>; language: 'vi' | 'en' }> = ({
  active,
  payload,
  language,
}) => {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const t = text[language];
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-fg shadow-sm">
      <p className="font-semibold">{row.current ? t.current : shortDate(row.date)}</p>
      <p>
        {row.averageScore.toFixed(1)}/10 · {t.questions(row.questionCount)}
      </p>
      {row.focused && <p className="text-fg-muted">{t.practice}</p>}
    </div>
  );
};

const DeltaBadge: React.FC<{ topic: TopicProgress; language: 'vi' | 'en' }> = ({ topic, language }) => {
  const t = text[language];
  if (topic.delta === null) return <p className="text-sm text-fg-muted">{t.first}</p>;
  // Huong tang / giam bang mui ten + chu, khong chi bang mau.
  const icon = topic.delta > 0 ? '▲' : topic.delta < 0 ? '▼' : '=';
  return (
    <p data-testid="topic-delta" className="text-sm font-semibold text-fg-soft">
      <span aria-hidden="true" className="mr-1">{icon}</span>
      {topic.delta === 0 ? t.same : t.delta(topic.delta)}
    </p>
  );
};

const TopicCard: React.FC<{ topic: TopicProgress; language: 'vi' | 'en' }> = ({ topic, language }) => {
  const t = text[language];
  const name = topic.name[language] || topic.name.en;
  const rows: ChartRow[] = topic.points.map((p) => ({ ...p, label: p.current ? t.current : shortDate(p.date) }));
  return (
    <li data-testid="topic-progress" className="rounded-2xl border border-line p-4 space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h4 className="font-semibold text-fg">{name}</h4>
          <DeltaBadge topic={topic} language={language} />
        </div>
        {topic.currentScore !== null && (
          <p className="text-fg">
            <span data-testid="topic-current-score" className="text-3xl font-black">{topic.currentScore.toFixed(1)}</span>
            <span className="text-sm font-bold text-fg-subtle">/10</span>
          </p>
        )}
      </div>
      <div className="h-44 w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 18, right: 8, left: -20, bottom: 0 }} barCategoryGap="30%">
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" tick={{ fill: AXIS_TEXT, fontSize: 12 }} axisLine={{ stroke: GRID }} tickLine={false} />
            <YAxis domain={[0, 10]} ticks={[0, 5, 10]} tick={{ fill: AXIS_TEXT, fontSize: 12 }} axisLine={false} tickLine={false} />
            <Tooltip cursor={{ fill: 'rgba(12, 52, 36, 0.06)' }} content={<PointTooltip language={language} />} />
            <Bar
              dataKey="averageScore"
              fill={BAR_COLOR}
              radius={[4, 4, 0, 0]}
              maxBarSize={36}
              isAnimationActive={false}
              label={(props: { x?: number | string; y?: number | string; width?: number | string; index?: number }) => {
                // Nhan truc tiep chon loc: chi ghi gia tri tren cot "Lan nay".
                const x = Number(props.x);
                const y = Number(props.y);
                const width = Number(props.width);
                const row = props.index !== undefined ? rows[props.index] : undefined;
                if (!row?.current || [x, y, width].some(Number.isNaN)) return <g />;
                return (
                  <text x={x + width / 2} y={y - 6} textAnchor="middle" fontSize={12} fontWeight={700} fill="#0C2A1E">
                    {row.averageScore.toFixed(1)}
                  </text>
                );
              }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* Bang du lieu cho trinh doc man hinh (bieu do o tren an voi cong nghe ho tro). */}
      <table className="sr-only">
        <caption>{t.tableCaption(name)}</caption>
        <thead>
          <tr>
            <th scope="col">{t.date}</th>
            <th scope="col">{t.score}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.sessionId} data-testid="topic-progress-row">
              <td>{row.current ? t.current : shortDate(row.date)}</td>
              <td>{row.averageScore.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </li>
  );
};

export const TopicProgressChart: React.FC<Props> = ({ sessionId, language }) => {
  const [topics, setTopics] = useState<TopicProgress[]>([]);
  const t = text[language];

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => interviewApi.fetchTopicProgress(sessionId))
      .then((result) => {
        if (active) setTopics(result.topics.filter((topic) => topic.points.length > 0));
      })
      // Khong lay duoc so lieu thi an muc nay, khong lam hong trang ket qua.
      .catch(() => {
        if (active) setTopics([]);
      });
    return () => {
      active = false;
    };
  }, [sessionId]);

  if (topics.length === 0) return null;
  return (
    <section data-testid="topic-progress-section" className="bg-surface rounded-3xl p-6 shadow-sm border border-line space-y-4">
      <div>
        <h3 className="text-xl font-bold text-fg">{t.title}</h3>
        <p className="text-sm text-fg-muted">{t.intro}</p>
      </div>
      <ul className="space-y-4">
        {topics.map((topic) => (
          <TopicCard key={topic.skillId} topic={topic} language={language} />
        ))}
      </ul>
    </section>
  );
};
