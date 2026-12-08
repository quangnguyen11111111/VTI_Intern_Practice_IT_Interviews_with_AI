// Tác dụng: Khung popup nổi (không chặn sơ đồ phía sau) chứa chi tiết của ô đang chọn trên sơ đồ luồng:
//   kéo thả bằng thanh tiêu đề để dời đi chỗ khác (không kéo ra khỏi màn hình), nút × hoặc phím Esc để đóng.
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { useT } from '../../i18n/translate';

export interface PopupPosition {
  x: number;
  y: number;
}

/** Bề rộng popup (px) và khoảng chừa tối thiểu với mép cửa sổ. */
const DETAIL_POPUP_WIDTH = 400;
const EDGE = 8;
/** Phần thanh tiêu đề luôn phải nằm trong màn hình để còn kéo lại được. */
const HANDLE_HEIGHT = 44;

/** Vị trí mặc định: góc trên bên phải, dưới thanh tiêu đề của trang. */
const defaultPosition = (): PopupPosition => ({
  x: Math.max(EDGE, window.innerWidth - DETAIL_POPUP_WIDTH - 24),
  y: 72
});

const clamp = ({ x, y }: PopupPosition): PopupPosition => ({
  x: Math.min(Math.max(EDGE, x), Math.max(EDGE, window.innerWidth - DETAIL_POPUP_WIDTH - EDGE)),
  y: Math.min(Math.max(EDGE, y), Math.max(EDGE, window.innerHeight - HANDLE_HEIGHT - EDGE))
});

interface DetailPopupProps {
  title: string;
  /** null: chưa kéo lần nào → góc trên bên phải. */
  position: PopupPosition | null;
  onMove: (position: PopupPosition) => void;
  onClose: () => void;
  children: ReactNode;
}

export const DetailPopup = ({ title, position, onMove, onClose, children }: DetailPopupProps) => {
  const { t } = useT();
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const { x, y } = clamp(position ?? defaultPosition());

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button')) return;
    drag.current = { dx: event.clientX - x, dy: event.clientY - y };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    onMove(clamp({ x: event.clientX - drag.current.dx, y: event.clientY - drag.current.dy }));
  };

  const endDrag = () => {
    drag.current = null;
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={t('projectMap.popup.label')}
      className="fixed z-50 flex animate-map-fade flex-col overflow-hidden rounded-xl border border-neutral-300 bg-white shadow-2xl"
      style={{ left: x, top: y, width: `min(${DETAIL_POPUP_WIDTH}px, calc(100vw - ${EDGE * 2}px))`, maxHeight: `calc(100vh - ${y + EDGE}px)` }}
    >
      <div
        data-testid="detail-popup-handle"
        className="flex shrink-0 cursor-move touch-none select-none items-center gap-2 border-b border-neutral-200 bg-neutral-50 py-2 pl-4 pr-2"
        title={t('projectMap.popup.drag')}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <span className="text-neutral-400" aria-hidden="true">
          ⠿
        </span>
        <span className="min-w-0 flex-1 truncate text-xs font-semibold uppercase tracking-wide text-neutral-500">{title}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('projectMap.popup.close')}
          title={t('projectMap.popup.closeEsc')}
          className="flex h-7 w-7 items-center justify-center rounded-md text-lg leading-none text-neutral-500 transition-colors duration-200 hover:bg-neutral-200 hover:text-neutral-900"
        >
          ×
        </button>
      </div>
      <div className="min-h-0 overflow-y-auto p-5">{children}</div>
    </div>
  );
};
