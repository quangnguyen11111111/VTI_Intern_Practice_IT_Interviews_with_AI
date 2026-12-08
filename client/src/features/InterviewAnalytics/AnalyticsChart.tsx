// Tác dụng: Biểu đồ điểm phỏng vấn theo thời gian.
import { useMemo } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import type { InterviewAnalyticsSeriesPoint } from '../../services/api/interviewApi';
import { DIMENSIONS, dimensionLabel } from '../InterviewResult/dimensions';
import { useT } from '../../i18n/translate';

interface Props {
  series: InterviewAnalyticsSeriesPoint[];
}

export const AnalyticsChart = ({ series }: Props) => {
  const { t, lang } = useT();
  const chartData = useMemo(
    () =>
      series.map((point) => {
        const dimensions = Object.fromEntries(
          point.dimensions.map((dimension) => [
            dimension.name,
            dimension.score
          ])
        );

        return {
          date: point.date,
          overall: point.overallScore,
          ...dimensions
        };
      }),
    [series]
  );

  return (
    <div
      className="w-full"
      aria-label={t('analytics.chartLabel')}
    >
      <div className="h-80 w-full sm:h-96">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{
              top: 10,
              right: 12,
              left: 0,
              bottom: 8
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(12 52 36 / 0.1)" />

            <XAxis
              dataKey="date"
              tick={{ fontSize: 12, fill: '#4A6658' }}
            />

            <YAxis
              domain={[0, 10]}
              tick={{ fontSize: 12, fill: '#4A6658' }}
            />

            <Tooltip
              formatter={(value, name) => [
                typeof value === 'number' ? `${value} / 10` : '—',
                dimensionLabel(String(name), lang)
              ]}
            />

            <Legend
              formatter={(value) => dimensionLabel(String(value), lang)}
            />

            <Line
              type="monotone"
              dataKey="overall"
              name="overall"
              stroke="#F97316"
              strokeWidth={3}
              dot={{ r: 3 }}
            />

            {DIMENSIONS.map((name, index) => (
              <Line
                key={name}
                type="monotone"
                dataKey={name}
                name={name}
                stroke={
                  [
                    '#16A34A',
                    '#CA8A04',
                    '#2563EB',
                    '#DC2626',
                    '#9333EA'
                  ][index]
                }
                strokeWidth={2}
                dot={{ r: 2 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <table className="sr-only">
        <caption>
          {t('analytics.tableCaption')}
        </caption>

        <thead>
          <tr>
            <th>{t('analytics.date')}</th>
            <th>{t('dimension.overall')}</th>

            {DIMENSIONS.map((name) => (
              <th key={name}>{dimensionLabel(name, lang)}</th>
            ))}
          </tr>
        </thead>

        <tbody>
          {series.map((point) => (
            <tr key={point.date}>
              <td>{point.date}</td>
              <td>{point.overallScore}</td>

              {DIMENSIONS.map((name) => (
                <td key={name}>
                  {point.dimensions.find(
                    (dimension) => dimension.name === name
                  )?.score ?? t('analytics.noData')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
