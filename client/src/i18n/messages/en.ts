// Tác dụng: Từ điển tiếng Anh của giao diện (F-13): gộp phần `en` của mọi module; kiểu Record<MessageKey, string>
//   buộc có đủ mọi key của vi.ts (quên gộp một module là tsc báo lỗi).
import type { MessageKey } from './vi';
import { common } from './common';
import { auth } from './auth';
import { intake } from './intake';
import { fit } from './fit';
import { setup } from './setup';
import { cv } from './cv';
import { history } from './history';
import { result } from './result';
import { profile } from './profile';
import { home } from './home';
import { room } from './room';
import { admin } from './admin';
import { projectMap } from './projectMap';
import { privacy } from './privacy';

export const en: Record<MessageKey, string> = {
  ...common.en,
  ...auth.en,
  ...intake.en,
  ...fit.en,
  ...setup.en,
  ...cv.en,
  ...history.en,
  ...result.en,
  ...profile.en,
  ...home.en,
  ...room.en,
  ...admin.en,
  ...projectMap.en,
  ...privacy.en,
};
