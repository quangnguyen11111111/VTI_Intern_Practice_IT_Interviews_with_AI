// Tác dụng: Từ điển tiếng Việt của giao diện (F-13): gộp phần `vi` của mọi module trong messages/. Kiểu
//   MessageKey (mọi key hợp lệ) lấy từ đây. Thêm module mới thì gộp ở đây VÀ ở en.ts.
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

export const vi = {
  ...common.vi,
  ...auth.vi,
  ...intake.vi,
  ...fit.vi,
  ...setup.vi,
  ...cv.vi,
  ...history.vi,
  ...result.vi,
  ...profile.vi,
  ...home.vi,
  ...room.vi,
  ...admin.vi,
  ...projectMap.vi,
  ...privacy.vi,
} as const;

export type MessageKey = keyof typeof vi;
