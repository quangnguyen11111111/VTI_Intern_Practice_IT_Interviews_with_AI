// Tác dụng: Trang chủ.
import React from "react";
import { Link } from "react-router-dom";
import { useAuthStore } from "../auth/authStore";

const CheckIcon: React.FC<{ className?: string }> = ({ className = "w-4 h-4" }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
  </svg>
);

/** Khung mô phỏng một buổi phỏng vấn đang diễn ra – chỉ để minh hoạ, không tương tác. */
const InterviewPreview: React.FC = () => (
  <div className="relative w-full max-w-md mx-auto lg:mx-0" aria-hidden="true">
    {/* Quầng sáng phía sau */}
    <div className="absolute -inset-6 bg-gradient-to-tr from-accent-500/15 via-transparent to-primary-500/20 blur-3xl rounded-[3rem]" />

    <div className="relative animate-float rounded-3xl border border-line-strong bg-surface/90 backdrop-blur-xl shadow-2xl shadow-forest-900/10 overflow-hidden">
      {/* Thanh tiêu đề */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-line bg-surface-2/80">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-yellow-400/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-accent-400/80" />
          <span className="ml-2 text-xs font-semibold text-fg-muted">Phòng phỏng vấn · Frontend Developer</span>
        </div>
        <span className="flex items-center gap-1.5 text-[11px] font-bold text-primary-600">
          <span className="w-2 h-2 rounded-full bg-primary-500 animate-pulse" />
          ĐANG DIỄN RA
        </span>
      </div>

      <div className="p-5 space-y-4">
        {/* Câu hỏi của AI */}
        <div className="flex gap-3">
          <div className="shrink-0 w-9 h-9 rounded-xl bg-gradient-to-br from-accent-400 to-accent-600 flex items-center justify-center text-xs font-black text-forest-950">
            AI
          </div>
          <div className="rounded-2xl rounded-tl-sm bg-surface-3 border border-line px-4 py-3 text-sm text-fg leading-relaxed">
            JD yêu cầu tối ưu hiệu năng React. Bạn hãy giải thích khi nào{" "}
            <code className="px-1 rounded bg-accent-500/10 text-accent-700">useMemo</code> thực sự cần, và khi nào nó
            là thừa?
          </div>
        </div>

        {/* Ứng viên đang trả lời */}
        <div className="flex gap-3 justify-end">
          <div className="rounded-2xl rounded-tr-sm bg-primary-500/15 border border-primary-400/30 px-4 py-3 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary-300 animate-typing" />
            <span className="w-2 h-2 rounded-full bg-primary-300 animate-typing [animation-delay:0.2s]" />
            <span className="w-2 h-2 rounded-full bg-primary-300 animate-typing [animation-delay:0.4s]" />
          </div>
          <div className="shrink-0 w-9 h-9 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-xs font-black text-white">
            Bạn
          </div>
        </div>

        {/* Độ phù hợp CV – JD */}
        <div className="rounded-2xl border border-line bg-surface-2/70 p-4">
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">Độ phù hợp với JD</span>
            <span className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-primary-500 to-accent-600">
              78%
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-surface-4 overflow-hidden">
            <div className="h-full w-[78%] rounded-full bg-gradient-to-r from-primary-500 via-yellow-400 to-accent-400" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-500/15 border border-accent-400/30 px-2.5 py-1 text-accent-700">
              <CheckIcon className="w-3 h-3" /> React
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-500/15 border border-accent-400/30 px-2.5 py-1 text-accent-700">
              <CheckIcon className="w-3 h-3" /> TypeScript
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-primary-500/15 border border-primary-400/40 px-2.5 py-1 text-primary-600">
              ! Tối ưu hiệu năng
            </span>
          </div>
        </div>
      </div>
    </div>

    {/* Nhãn nổi */}
    <div className="absolute -left-4 sm:-left-10 top-[150px] rotate-[-4deg] rounded-2xl border border-accent-400/40 bg-surface px-3.5 py-2.5 shadow-xl shadow-forest-900/10">
      <p className="text-[11px] font-semibold text-fg-subtle">Nhận xét ngay</p>
      <p className="text-sm font-bold text-accent-700">sau từng câu trả lời</p>
    </div>
    <div className="absolute -right-3 sm:-right-8 -bottom-5 rotate-[3deg] rounded-2xl border border-primary-400/50 bg-surface px-3.5 py-2.5 shadow-xl shadow-forest-900/10">
      <p className="text-[11px] font-semibold text-fg-subtle">Câu hỏi bám theo</p>
      <p className="text-sm font-bold text-primary-600">đúng chỗ CV còn thiếu</p>
    </div>
  </div>
);

const features = [
  {
    tone: "primary",
    title: "Đánh giá đa chiều",
    desc: "AI phân tích câu trả lời dựa trên kỹ năng chuyên môn, kỹ năng giải quyết vấn đề và kỹ năng giao tiếp.",
    icon: "M13 10V3L4 14h7v7l9-11h-7z",
  },
  {
    tone: "accent",
    title: "Mô phỏng thực tế",
    desc: "Bộ câu hỏi được sinh ra động (dynamic) dựa trên Job Description (JD) thực tế của các doanh nghiệp.",
    icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
  },
  {
    tone: "primary",
    title: "Lộ trình học tập",
    desc: "Nhận đề xuất cải thiện cụ thể sau mỗi lần phỏng vấn, giúp bạn lấp đầy lỗ hổng kiến thức nhanh chóng.",
    icon: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
  },
] as const;

const toneClasses = {
  primary: {
    box: "bg-primary-500/15 border-primary-400/30 group-hover:bg-primary-500",
    icon: "text-primary-600",
    card: "hover:border-primary-400/50",
  },
  accent: {
    box: "bg-accent-500/15 border-accent-400/30 group-hover:bg-accent-500",
    icon: "text-accent-700",
    card: "hover:border-accent-400/50",
  },
} as const;

const steps = [
  {
    title: "Đối chiếu CV với JD",
    desc: "Tải JD và CV lên, hệ thống chỉ ra bạn đạt bao nhiêu phần yêu cầu và CV cần sửa gì.",
  },
  {
    title: "Phỏng vấn đúng chỗ cần",
    desc: "AI đặt câu hỏi bám vào đúng phần giao giữa JD và CV của bạn, không hỏi lan man.",
  },
  {
    title: "Cải thiện & học thêm",
    desc: "Nhận lộ trình học cụ thể, độ phù hợp ước tính được cập nhật lại sau mỗi buổi.",
  },
];

export const HomePage: React.FC = () => {
  const user = useAuthStore((state) => state.user);

  return (
    <div className="flex flex-col w-full selection:bg-primary-500 selection:text-white">
      {/* Hero Section */}
      <section className="relative px-4 sm:px-6 lg:px-8 pt-16 pb-24 lg:pt-24 lg:pb-32 max-w-7xl mx-auto w-full">
        <div className="grid items-center gap-16 lg:grid-cols-[1.1fr_1fr]">
          <div className="text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent-400/30 bg-accent-500/10 px-4 py-1.5 mb-8 animate-fade-in-up">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-primary-400 opacity-75 animate-ping" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary-500" />
              </span>
              <span className="text-sm font-semibold text-accent-700">Luyện phỏng vấn IT cùng AI · bám sát JD thật</span>
            </div>

            <h1
              className="text-4xl font-extrabold text-fg tracking-tight sm:text-5xl lg:text-6xl leading-[1.1] animate-fade-in-up"
              style={{ animationDelay: "100ms" }}
            >
              <span className="block">Đối Chiếu CV Với JD</span>
              <span className="block mt-2 pb-1 text-transparent bg-clip-text bg-gradient-to-r from-primary-500 via-amber-500 to-accent-600 bg-300% animate-gradient">
                Trước Khi Phỏng Vấn
              </span>
            </h1>

            <p
              className="mt-6 text-lg sm:text-xl text-fg-muted max-w-xl mx-auto lg:mx-0 font-medium animate-fade-in-up"
              style={{ animationDelay: "200ms" }}
            >
              Tải JD bạn muốn ứng tuyển và CV của bạn lên. Hệ thống chỉ ra bạn đã đạt bao nhiêu phần yêu cầu, CV cần sửa chỗ
              nào, cần học thêm gì — rồi phỏng vấn bạn đúng vào những chỗ đó.
            </p>

            <div
              className="mt-10 flex flex-col sm:flex-row gap-4 justify-center lg:justify-start animate-fade-in-up"
              style={{ animationDelay: "300ms" }}
            >
              <Link
                to="/setup"
                className="inline-flex justify-center items-center px-8 py-4 rounded-2xl text-lg font-bold text-white bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-400 hover:to-primary-500 shadow-lg shadow-primary-900/40 animate-glow hover:-translate-y-1 transition-all group relative overflow-hidden"
              >
                <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/25 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]"></div>
                Đối chiếu CV với JD ngay
                <svg
                  className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </Link>

              <Link
                to={user ? "/history" : "/register"}
                className="inline-flex justify-center items-center px-8 py-4 rounded-2xl text-lg font-bold text-accent-700 bg-accent-500/5 hover:bg-accent-500/15 border border-accent-400/60 hover:border-accent-300 hover:-translate-y-0.5 transition-all"
              >
                {user ? "Xem lịch sử" : "Đăng ký miễn phí"}
              </Link>
            </div>

            <ul
              className="mt-10 flex flex-wrap justify-center lg:justify-start gap-x-6 gap-y-3 text-sm font-medium text-fg-muted animate-fade-in-up"
              style={{ animationDelay: "400ms" }}
            >
              {["Câu hỏi sinh từ JD thật", "Chấm điểm đa chiều", "Lộ trình học sau mỗi buổi"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-500/20 text-accent-700">
                    <CheckIcon className="w-3 h-3" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="animate-fade-in-up" style={{ animationDelay: "250ms" }}>
            <InterviewPreview />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 bg-surface/60 backdrop-blur-sm border-y border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary-600 mb-3">Vì sao hiệu quả</p>
            <h2 className="text-3xl font-bold text-fg sm:text-4xl">Tại sao chọn ME AI Interview?</h2>
            <p className="mt-4 text-lg text-fg-muted">
              Những tính năng vượt trội giúp bạn chuẩn bị tốt nhất cho buổi phỏng vấn thực tế.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {features.map((f) => {
              const t = toneClasses[f.tone];
              return (
                <div
                  key={f.title}
                  className={`bg-surface-2 rounded-3xl p-8 border border-line ${t.card} hover:shadow-xl hover:shadow-forest-900/10 transition-all hover:-translate-y-1 group`}
                >
                  <div
                    className={`w-14 h-14 rounded-2xl border flex items-center justify-center mb-6 transition-colors ${t.box}`}
                  >
                    <svg
                      className={`w-7 h-7 ${t.icon} group-hover:text-white transition-colors`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={f.icon} />
                    </svg>
                  </div>
                  <h3 className="text-xl font-bold text-fg mb-3">{f.title}</h3>
                  <p className="text-fg-muted">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it Works Section */}
      <section className="py-24 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-accent-700 mb-3">Quy trình</p>
            <h2 className="text-3xl font-bold text-fg sm:text-4xl">Đối chiếu → Phỏng vấn → Cải thiện</h2>
            <p className="mt-4 text-lg text-fg-muted">
              Ba bước để biết bạn đang đứng ở đâu trước khi phỏng vấn, chứ không chỉ đoán.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 relative">
            <div className="hidden md:block absolute top-12 left-[16%] right-[16%] h-0.5 bg-gradient-to-r from-primary-500 via-yellow-400 to-accent-400 opacity-60 z-0"></div>

            {steps.map((s, i) => (
              <div key={s.title} className="relative z-10 flex flex-col items-center text-center">
                <div
                  className={`w-24 h-24 rounded-full border-4 flex items-center justify-center mb-6 shadow-lg shadow-forest-900/10 bg-surface ${
                    i === 2 ? "border-accent-400/60" : "border-primary-400/60"
                  }`}
                >
                  <span className={`text-3xl font-black ${i === 2 ? "text-accent-700" : "text-primary-600"}`}>{i + 1}</span>
                </div>
                <h3 className="text-xl font-bold text-fg mb-2">{s.title}</h3>
                <p className="text-fg-muted">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-br from-primary-600 via-primary-500 to-primary-600 relative overflow-hidden">
        <div className="absolute inset-0 opacity-15 text-forest-950">
          <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="pattern-circles" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
                <circle cx="20" cy="20" r="2" fill="currentColor" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#pattern-circles)" />
          </svg>
        </div>

        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-extrabold text-white sm:text-4xl mb-6">Sẵn sàng để bắt đầu hành trình của bạn?</h2>
          <p className="text-primary-50 text-lg mb-10 max-w-2xl mx-auto">
            Gia nhập cùng hàng ngàn ứng viên khác đang sử dụng hệ thống của chúng tôi để chuẩn bị cho cơ hội nghề nghiệp
            tiếp theo.
          </p>
          <Link
            to="/register"
            className="inline-flex justify-center items-center gap-2 px-8 py-4 rounded-2xl text-lg font-bold text-accent-300 bg-forest-950 hover:bg-forest-900 shadow-xl shadow-forest-900/10 hover:-translate-y-1 transition-all"
          >
            Tạo tài khoản miễn phí
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </Link>
        </div>
      </section>
    </div>
  );
};
