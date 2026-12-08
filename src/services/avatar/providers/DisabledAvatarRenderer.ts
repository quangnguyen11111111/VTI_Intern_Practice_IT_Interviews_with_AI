// Tác dụng: Máy dựng hình bị tắt (AVATAR_PROVIDER=disabled, mặc định): health báo không sẵn sàng, mọi lệnh
//   khác ném AvatarRendererError UNREACHABLE. Client thấy "không sẵn sàng" thì dùng ảnh tĩnh + giọng trình duyệt.
import { injectable } from 'tsyringe';
import { AvatarHealth, AvatarRendererError, IAvatarRenderer } from './IAvatarRenderer';

const off = () => new AvatarRendererError('UNREACHABLE', 'avatar renderer disabled');

@injectable()
export class DisabledAvatarRenderer implements IAvatarRenderer {
  readonly name = 'disabled' as const;

  async health(): Promise<AvatarHealth> {
    return { ok: false, sessions: 0 };
  }

  async openSession(): Promise<never> {
    throw off();
  }

  async speak(): Promise<never> {
    throw off();
  }

  async interrupt(): Promise<never> {
    throw off();
  }

  async nod(): Promise<never> {
    throw off();
  }

  async isSpeaking(): Promise<never> {
    throw off();
  }

  async closeSession(): Promise<never> {
    throw off();
  }
}
