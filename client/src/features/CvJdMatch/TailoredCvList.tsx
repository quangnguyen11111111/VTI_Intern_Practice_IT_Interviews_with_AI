// Tác dụng: Danh sách các bản "CV theo JD" đã soạn (GET /fit-assessments/tailored-cvs) ở cuối trang /fit, để mở
//   lại báo cáo hoặc bản CV cũ. Lỗi tải thì ẩn đi, trang vẫn dùng được.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fitApi } from '../../services/api/fitApi';
import type { TailoredCvListItem } from '../../types/intake';
import { useT } from '../../i18n/translate';
import { localeOf } from '../../i18n/languageStore';

export const TailoredCvList: React.FC = () => {
  const [items, setItems] = useState<TailoredCvListItem[]>([]);
  const { t, lang } = useT();

  useEffect(() => {
    let cancelled = false;
    fitApi
      .listTailoredCvs()
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch(() => {
        // Danh sách phụ: lỗi thì coi như rỗng.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="max-w-3xl mx-auto mt-10">
      <h2 className="text-lg font-bold text-fg mb-3">{t('match.tailored.title', { count: items.length })}</h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {items.map((item) => (
          <li key={item.assessmentId} className="p-4 rounded-2xl border border-line bg-surface">
            <p className="font-semibold text-fg truncate">{item.jobTitle}</p>
            <p className="text-sm text-fg-subtle">
              {t('match.tailored.meta', { score: item.score, date: new Date(item.updatedAt).toLocaleString(localeOf(lang)) })}
            </p>
            <div className="mt-2 flex gap-4 text-sm font-semibold">
              <Link to={`/fit/${item.assessmentId}`} className="text-primary-600 hover:text-primary-700">
                {t('match.tailored.openReport')}
              </Link>
              <Link to={`/fit/${item.assessmentId}/cv`} className="text-primary-600 hover:text-primary-700">
                {t('match.tailored.openCv')}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};
