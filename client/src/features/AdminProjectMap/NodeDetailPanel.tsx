// Tác dụng: Nội dung chi tiết của ô đang chọn trên sơ đồ (hiện trong popup kéo thả DetailPopup), viết cho người mới vào dự án: tầng này là gì, bước
//   này làm gì, làm như thế nào (các ý đánh số), lưu ý, rồi đến file (sao chép được), hàm xử lý, endpoint,
//   tác dụng của file (lấy từ dòng "Tác dụng") và các bước tiếp theo. Ô gốc: tóm tắt + cách đọc sơ đồ.
import { useState, type ReactNode } from 'react';

import { LAYER_STYLES, METHOD_STYLES } from './layerStyles';
import { isFeatureRoot, type MapItem } from './treeUtils';
import type { ProjectMapFeature } from './types';

/** Đoạn nằm giữa hai dấu backtick hiển thị dạng code (mô tả viết theo kiểu Markdown). */
const withInlineCode = (text: string) =>
  text.split('`').map((part, index) =>
    index % 2 === 1 ? (
      <code key={index} className="rounded bg-neutral-100 px-1 font-mono text-[0.85em] text-neutral-900">
        {part}
      </code>
    ) : (
      part
    )
  );

const SectionTitle = ({ children }: { children: ReactNode }) => (
  <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-neutral-500">{children}</h3>
);

interface NodeDetailPanelProps {
  feature: ProjectMapFeature;
  /** Đường đi từ gốc (chức năng) tới ô đang chọn. */
  path: MapItem[];
  fileDescriptions: Record<string, string>;
  onSelect: (id: string) => void;
}

export const NodeDetailPanel = ({ feature, path, fileDescriptions, onSelect }: NodeDetailPanelProps) => {
  const current = path[path.length - 1];
  const fileDescription = !isFeatureRoot(current) && current.file ? fileDescriptions[current.file] : undefined;
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      window.setTimeout(() => setCopied((value) => (value === text ? null : value)), 1500);
    } catch {
      setCopied(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <nav className="flex flex-wrap items-center gap-1 text-xs text-neutral-500" aria-label="Vị trí trong luồng">
        {path.map((item, index) => (
          <span key={item.id} className="flex items-center gap-1">
            {index > 0 && <span aria-hidden="true">›</span>}
            {index < path.length - 1 ? (
              <button type="button" onClick={() => onSelect(item.id)} className="hover:text-neutral-900 hover:underline">
                {item.title}
              </button>
            ) : (
              <span className="font-semibold text-neutral-700">{item.title}</span>
            )}
          </span>
        ))}
      </nav>

      {isFeatureRoot(current) ? (
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-neutral-900">{feature.title}</h2>
          <p className="text-sm leading-relaxed text-neutral-700">{withInlineCode(feature.summary)}</p>
          <section className="rounded-lg bg-neutral-50 px-4 py-3">
            <SectionTitle>Cách đọc sơ đồ</SectionTitle>
            <ol className="list-decimal space-y-1 pl-4 text-sm leading-relaxed text-neutral-700">
              <li>Đọc từ trái sang phải: mỗi cột sâu hơn là bước được bước bên trái gọi tới.</li>
              <li>Thường đi theo thứ tự: trang → hook / component → API client → route → controller → service → dữ liệu.</li>
              <li>Mỗi ô ghi bước đó làm gì; bấm vào ô để mở các bước con và xem giải thích đầy đủ ở khung này; bấm lại ô đó (hoặc ×, Esc) để đóng khung.</li>
              <li>Ô viền nét đứt là nhánh gom các bước, không phải file.</li>
            </ol>
          </section>
          <p className="text-xs text-neutral-500">{feature.nodeCount} bước trong chức năng này.</p>
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <span className={`inline-block rounded px-2 py-0.5 text-xs font-bold ${LAYER_STYLES[current.layer].badge}`}>
              {LAYER_STYLES[current.layer].label}
            </span>
            <h2 className="mt-2 text-lg font-bold leading-snug text-neutral-900">{current.title}</h2>
            <p className="mt-1 text-xs leading-relaxed text-neutral-500">
              <span className="font-semibold">{LAYER_STYLES[current.layer].label} là gì?</span>{' '}
              {LAYER_STYLES[current.layer].explain}
            </p>
          </div>

          {current.does && (
            <section>
              <SectionTitle>Bước này làm gì</SectionTitle>
              <p className="text-[15px] leading-relaxed text-neutral-900">{withInlineCode(current.does)}</p>
            </section>
          )}

          {current.how && current.how.length > 0 && (
            <section>
              <SectionTitle>Làm như thế nào</SectionTitle>
              <ol className="space-y-2 text-sm leading-relaxed text-neutral-700">
                {current.how.map((line, index) => (
                  <li key={index} className="flex gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-neutral-300 text-[11px] font-semibold text-neutral-600">
                      {index + 1}
                    </span>
                    <span>{withInlineCode(line)}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {current.note && (
            <section className="rounded-r-lg border-l-4 border-neutral-900 bg-neutral-50 px-3 py-2">
              <SectionTitle>Lưu ý</SectionTitle>
              <p className="text-sm leading-relaxed text-neutral-700">{withInlineCode(current.note)}</p>
            </section>
          )}

          {current.endpoint && (
            <section>
              <SectionTitle>Endpoint</SectionTitle>
              <div className="flex items-center gap-2 rounded-lg bg-neutral-50 px-3 py-2">
                <span className={`rounded px-1.5 py-0.5 text-xs font-bold ${METHOD_STYLES[current.endpoint.method]}`}>
                  {current.endpoint.method}
                </span>
                <code className="break-all text-sm text-neutral-700">{current.endpoint.fullPath}</code>
              </div>
            </section>
          )}

          {current.file && (
            <section>
              <SectionTitle>File</SectionTitle>
              <div className="flex items-start gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
                <code className="min-w-0 flex-1 break-all text-sm text-neutral-900">backend/{current.file}</code>
                <button
                  type="button"
                  onClick={() => void copy(`backend/${current.file}`)}
                  className="shrink-0 rounded border border-neutral-200 bg-white px-2 py-0.5 text-xs font-semibold text-neutral-700 transition-colors duration-200 hover:text-neutral-900"
                >
                  {copied === `backend/${current.file}` ? 'Đã chép' : 'Chép'}
                </button>
              </div>
            </section>
          )}

          {current.symbols && current.symbols.length > 0 && (
            <section>
              <SectionTitle>Hàm / class xử lý</SectionTitle>
              <div className="flex flex-wrap gap-1.5">
                {current.symbols.map((symbol) => (
                  <button
                    key={symbol}
                    type="button"
                    onClick={() => void copy(symbol)}
                    title="Bấm để chép tên"
                    className="rounded border border-neutral-200 bg-white px-2 py-0.5 font-mono text-xs text-neutral-800 hover:bg-neutral-100"
                  >
                    {copied === symbol ? 'Đã chép' : symbol}
                  </button>
                ))}
              </div>
            </section>
          )}

          {fileDescription && (
            <section>
              <SectionTitle>Tác dụng chung của file</SectionTitle>
              <p className="text-sm leading-relaxed text-neutral-600">{withInlineCode(fileDescription)}</p>
            </section>
          )}
        </div>
      )}

      {current.children.length > 0 && (
        <section>
          <SectionTitle>Bước tiếp theo ({current.children.length})</SectionTitle>
          <ul className="space-y-1">
            {current.children.map((child) => (
              <li key={child.id}>
                <button
                  type="button"
                  onClick={() => onSelect(child.id)}
                  className="flex w-full items-start gap-2 rounded px-2 py-1.5 text-left text-sm transition-colors duration-200 hover:bg-neutral-50"
                >
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full border border-neutral-300 ${LAYER_STYLES[child.layer].bar}`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-neutral-800">{child.title}</span>
                    {child.does && <span className="block text-xs leading-snug text-neutral-500">{child.does}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
