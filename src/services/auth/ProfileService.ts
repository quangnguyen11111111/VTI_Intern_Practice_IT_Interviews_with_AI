// Tác dụng: Nghiệp vụ hồ sơ người dùng & đồng ý CV.
import User, { IUser } from '../../models/user.model';
import { SafeUser } from '../../types/auth.type';
import { AppError } from '../../utils/AppError';
import { UpdateProfileInput } from '../../validators/profile.validator';

const toSafeProfile = (user: IUser): SafeUser => ({
  id: user._id.toString(),
  email: user.email,
  fullName: user.fullName,
  role: user.role,
  status: user.status,
  avatarUrl: user.avatarUrl ?? null,
  currentLevel: user.currentLevel ?? null,
  githubUrl: user.githubUrl ?? null,
  linkedinUrl: user.linkedinUrl ?? null,
  bio: user.bio ?? null,
  cvConsentAt: user.cvConsentAt ?? null,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export const getCurrentProfile = async (userId: string): Promise<SafeUser> => {
  const user = await User.findOne({ _id: userId, status: 'ACTIVE' });
  if (!user) {
    throw new AppError('Người dùng không tồn tại hoặc không hoạt động', 401, 'AUTH_UNAUTHORIZED');
  }
  return toSafeProfile(user);
};

export const updateCurrentProfile = async (
  userId: string,
  input: UpdateProfileInput
): Promise<SafeUser> => {
  const updatedUser = await User.findOneAndUpdate(
    { _id: userId, status: 'ACTIVE' },
    { $set: input },
    { returnDocument: 'after', runValidators: true }
  );

  if (!updatedUser) {
    throw new AppError('Người dùng không tồn tại hoặc không hoạt động', 401, 'AUTH_UNAUTHORIZED');
  }
  return toSafeProfile(updatedUser);
};

export const setCvConsent = async (userId: string, granted: boolean): Promise<SafeUser> => {
  const updatedUser = await User.findOneAndUpdate(
    { _id: userId, status: 'ACTIVE' },
    { $set: { cvConsentAt: granted ? new Date() : null } },
    { returnDocument: 'after' }
  );

  if (!updatedUser) {
    throw new AppError('Người dùng không tồn tại hoặc không hoạt động', 401, 'AUTH_UNAUTHORIZED');
  }
  return toSafeProfile(updatedUser);
};
