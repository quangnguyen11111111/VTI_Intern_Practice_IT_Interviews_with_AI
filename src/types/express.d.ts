// Tác dụng: Mở rộng kiểu `Request` (user, tokenPayload…). File khai báo kiểu, không import trực tiếp.
import { IUser } from '../models/user.model';
import { JwtTokenPayload } from './auth.type';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      user?: IUser;
      tokenPayload?: JwtTokenPayload;
      resource?: unknown;
    }
  }
}
