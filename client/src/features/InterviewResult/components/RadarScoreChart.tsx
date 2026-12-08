// Tác dụng: Biểu đồ radar điểm theo từng tiêu chí.
import React, { useMemo } from 'react';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip } from 'recharts';
import type { InterviewSession } from '../../InterviewRoom/types';
import { translate } from '../../../i18n/translate';
import { dimensionLabel } from '../dimensions';

interface Props {
  dimensions: NonNullable<InterviewSession['dimensions']>;
  language: 'vi' | 'en';
}

export const RadarScoreChart: React.FC<Props> = ({ dimensions, language }) => {
  const chartData = useMemo(() => {
    return dimensions.map(d => ({
      subject: dimensionLabel(d.name, language),
      score: d.score,
      fullMark: 10,
    }));
  }, [dimensions, language]);

  if (chartData.length === 0) {
    return <div className="text-fg-muted text-center py-8">{translate(language, 'result.radar.empty')}</div>;
  }

  return (
    <div className="w-full h-72 md:h-96">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="70%" data={chartData}>
          <PolarGrid />
          <PolarAngleAxis dataKey="subject" tick={{ fill: '#1F3D30', fontSize: 13, fontWeight: 500 }} />
          <PolarRadiusAxis angle={30} domain={[0, 10]} />
          <Tooltip 
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(value: any) => [`${value} / 10`, translate(language, 'result.radar.average')]} 
            contentStyle={{ borderRadius: '12px', border: '1px solid rgb(12 52 36 / 0.12)', background: '#FFFFFF', color: '#0C2A1E', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.08)' }}
          />
          <Radar
            name={translate(language, 'result.radar.candidate')}
            dataKey="score"
            stroke="#F97316"
            fill="#22C55E"
            fillOpacity={0.4}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
};
