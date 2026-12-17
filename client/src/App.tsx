// Tác dụng: Khai báo toàn bộ route (react-router-dom) trong `MainLayout`: GuestRoute
//   (login/register/forgot/reset), ProtectedRoute mọi role (profile, change-password), chỉ ADMIN
//   (`/admin/*`), CANDIDATE/INTERVIEWER (`/setup`, `/history`, `/analytics`, `/interview/:sessionId`,
//   `/result`, `/fit` (Đối chiếu CV & JD), `/fit/:id` (màn hình đối chiếu một trang; `/fit/:id/cv` cũ chuyển về đây)).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * Điểm bắt đầu khi lần một màn hình: tìm URL ở đây → component trang trong pages/ → hook features/<Tên>/useXxx.ts
 * → hàm gọi API trong services/api/xxxApi.ts → route backend /api/v1/... (xem backend/src/routes/index.ts).
 * Luồng chính của người dùng: /setup "Trải nghiệm phỏng vấn" (JD → CV → chọn chế độ) → /interview/:sessionId
 * → /interview/:sessionId/result. Luồng phụ: /fit "Đối chiếu CV & JD" (JD → CV) → /fit/:id đối chiếu + sửa CV trên một trang.
 */
import {
  BrowserRouter as Router,
  Navigate,
  Routes,
  Route,
  useParams
} from 'react-router-dom';

import { HomePage } from './pages/HomePage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { InterviewSetupPage } from './pages/InterviewSetupPage';
import { InterviewRoomPage } from './pages/InterviewRoomPage';

import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ProfilePage } from './pages/ProfilePage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { ChangePasswordPage } from './pages/ChangePasswordPage';
import { AuthBootstrap } from './auth/AuthBootstrap';
import {
  GuestRoute,
  ProtectedRoute
} from './auth/ProtectedRoute';

import { AdminUsersPage } from './pages/AdminUsersPage';
import { AdminMetricsPage } from './pages/AdminMetricsPage';
import { InterviewResultPage } from './pages/InterviewResultPage';
import { InterviewHistoryPage } from './pages/InterviewHistoryPage';
import { InterviewAnalyticsPage } from './pages/InterviewAnalyticsPage';
import AdminSkillTaxonomyPage from './pages/AdminSkillTaxonomyPage';
import AdminRoleLevelTechPage from './pages/AdminRoleLevelTechPage';
import AdminFitPolicyPage from './pages/AdminFitPolicyPage';
import AdminQuestionBankPage from './pages/AdminQuestionBankPage';
import AdminInterviewBlueprintPage from './pages/AdminInterviewBlueprintPage';
import { AdminProjectMapPage } from './pages/AdminProjectMapPage';
import { AdminAvatarServerPage } from './pages/AdminAvatarServerPage';
import { CvJdWorkspacePage } from './pages/CvJdWorkspacePage';
import { CvJdMatchPage } from './pages/CvJdMatchPage';
import { MainLayout } from './components/layout/MainLayout';

// Link cũ /fit/:id/cv (trang soạn CV riêng trước MATCH-2) → màn hình đối chiếu một trang.
function LegacyTailoredCvRedirect() {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/fit/${id}`} replace />;
}

function App() {
  return (
    <Router>
      <AuthBootstrap>
        <Routes>
          <Route element={<MainLayout />}>
            <Route
              path="/"
              element={<HomePage />}
            />

            {/* PRIVACY-1: chinh sach quyen rieng tu, ai cung xem duoc. */}
            <Route
              path="/privacy"
              element={<PrivacyPolicyPage />}
            />

            <Route element={<GuestRoute />}>
              <Route
                path="/login"
                element={<LoginPage />}
              />

              <Route
                path="/register"
                element={<RegisterPage />}
              />

              <Route
                path="/forgot-password"
                element={<ForgotPasswordPage />}
              />

              <Route
                path="/reset-password"
                element={<ResetPasswordPage />}
              />
            </Route>

            <Route
              element={
                <ProtectedRoute
                  allowedRoles={[
                    'CANDIDATE',
                    'INTERVIEWER',
                    'ADMIN'
                  ]}
                />
              }
            >
              <Route
                path="/profile"
                element={<ProfilePage />}
              />

              <Route
                path="/change-password"
                element={<ChangePasswordPage />}
              />

              <Route
                path="/admin/users"
                element={<AdminUsersPage />}
              />
            </Route>

            <Route
              element={
                <ProtectedRoute
                  allowedRoles={['ADMIN']}
                />
              }
            >
              <Route
                path="/admin/metrics"
                element={<AdminMetricsPage />}
              />

              <Route
                path="/admin/skill-taxonomy"
                element={<AdminSkillTaxonomyPage />}
              />

              <Route
                path="/admin/taxonomy"
                element={<AdminRoleLevelTechPage />}
              />

              <Route
                path="/admin/fit-policy"
                element={<AdminFitPolicyPage />}
              />

              <Route
                path="/admin/question-bank"
                element={<AdminQuestionBankPage />}
              />

              <Route
                path="/admin/blueprints"
                element={<AdminInterviewBlueprintPage />}
              />

              <Route
                path="/admin/project-map"
                element={<AdminProjectMapPage />}
              />

              <Route
                path="/admin/avatar-server"
                element={<AdminAvatarServerPage />}
              />
            </Route>

            <Route
              element={
                <ProtectedRoute
                  allowedRoles={[
                    'CANDIDATE',
                    'INTERVIEWER'
                  ]}
                />
              }
            >
              <Route
                path="/setup"
                element={<InterviewSetupPage />}
              />

              <Route
                path="/history"
                element={<InterviewHistoryPage />}
              />

              <Route
                path="/analytics"
                element={<InterviewAnalyticsPage />}
              />

              <Route
                path="/interview/:sessionId"
                element={<InterviewRoomPage />}
              />

              <Route
                path="/interview/:sessionId/result"
                element={<InterviewResultPage />}
              />

              <Route
                path="/fit"
                element={<CvJdMatchPage />}
              />

              <Route
                path="/fit/:id"
                element={<CvJdWorkspacePage />}
              />

              <Route
                path="/fit/:id/cv"
                element={<LegacyTailoredCvRedirect />}
              />
            </Route>
          </Route>
        </Routes>
      </AuthBootstrap>
    </Router>
  );
}

export default App;