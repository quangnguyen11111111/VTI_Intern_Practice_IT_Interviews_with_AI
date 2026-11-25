// Tác dụng: Văn bản mẫu (CV, JD tiếng Việt/Anh và tài liệu không liên quan) để kiểm thử bộ chặn tải
//   nhầm / tải bừa file ở bước JD và CV. Dữ liệu bịa, không chứa thông tin cá nhân thật.

export const CV_VI = `
NGUYỄN VĂN AN
Backend Developer
Email: an.nguyen@example.invalid | SĐT: 0901 234 567 | github.com/an-dev

MỤC TIÊU NGHỀ NGHIỆP
Trở thành kỹ sư backend vững về thiết kế hệ thống phân tán trong 2 năm tới.

KINH NGHIỆM LÀM VIỆC
Công ty Phần mềm ABC | Backend Developer | 03/2021 - nay
- Xây dựng API thanh toán bằng Node.js, Express, MongoDB phục vụ 200k người dùng.
- Giảm 40% thời gian phản hồi nhờ thêm Redis cache.

DỰ ÁN
Hệ thống đặt vé xem phim (2020 - 2021)
Vai trò: Backend. Công nghệ: NestJS, PostgreSQL, Docker.

KỸ NĂNG
JavaScript, TypeScript, Node.js, MongoDB, Redis, Docker, Git

HỌC VẤN
Đại học Bách Khoa Hà Nội - Kỹ thuật phần mềm, tốt nghiệp 2021, GPA 3.2/4
`.trim();

export const CV_EN = `
JOHN SMITH
Frontend Engineer | linkedin.com/in/john-smith-dev

SUMMARY
Frontend engineer with 4 years building React applications for e-commerce.

WORK EXPERIENCE
Shopify Partner Agency — Frontend Engineer — 2020 - present
I built a design system used by 6 product teams and led the migration to TypeScript.

EDUCATION
Bachelor of Computer Science, State University, 2020

SKILLS
React, TypeScript, Next.js, Jest, Cypress, CSS

CERTIFICATIONS
AWS Certified Cloud Practitioner (2022)
`.trim();

export const JD_VI = `
CÔNG TY CÔNG NGHỆ XYZ TUYỂN DỤNG BACKEND DEVELOPER (NODE.JS)

Mô tả công việc
- Phát triển và bảo trì các dịch vụ backend cho nền tảng thương mại điện tử.
- Tham gia thiết kế kiến trúc microservices, review code cho thành viên trong nhóm.

Yêu cầu ứng viên
- Ít nhất 2 năm kinh nghiệm với Node.js, Express.
- Thành thạo MongoDB hoặc PostgreSQL; hiểu biết về Docker.
- Ưu tiên ứng viên đã làm việc với Kafka, Kubernetes.

Quyền lợi
- Mức lương: 20 - 35 triệu, thưởng lương tháng 13.
- Bảo hiểm sức khoẻ, 15 ngày nghỉ phép, team building hằng năm.

Địa điểm làm việc: Cầu Giấy, Hà Nội. Thời gian: thứ 2 đến thứ 6.
Cách thức ứng tuyển: gửi CV về hr@example.invalid trước ngày 30/12.
`.trim();

export const JD_EN = `
Senior QA Engineer (Automation) — Remote

About the role
We are looking for a QA engineer to own test automation for our payment platform.

Responsibilities
- Design and maintain automated test suites with Playwright and Cypress.
- Work with developers to define acceptance criteria.

Requirements
- At least 3 years of experience in software testing.
- Solid knowledge of API testing (Postman, REST Assured).
- Experience with CI/CD is a plus.

Benefits
- Competitive salary up to 2500 USD, annual leave 18 days, health insurance.

How to apply: send your CV to jobs@example.invalid.
`.trim();

/** Bài viết kỹ thuật: có chữ "skills", "projects", "experience" nhưng không phải CV hay JD. */
export const TECH_ARTICLE = `
Tối ưu hiệu năng ứng dụng React trong năm 2024

React là thư viện phổ biến để xây dựng giao diện người dùng. Bài viết này chia sẻ những kinh nghiệm
thực tế khi tối ưu các projects lớn, cũng như các skills mà mỗi lập trình viên frontend nên có.
Đầu tiên, hãy đo đạc trước khi tối ưu: dùng React Profiler để tìm component render lại quá nhiều lần.
Tiếp theo, chia nhỏ bundle bằng dynamic import và lazy loading cho các trang ít truy cập.
Cuối cùng, cân nhắc memo hoá có chọn lọc, vì useMemo và React.memo cũng có chi phí riêng của chúng.
Những kỹ thuật này giúp trang tải nhanh hơn rõ rệt trên thiết bị di động cấu hình thấp.
`.trim();

/** Hoá đơn mua hàng: hoàn toàn không liên quan. */
export const INVOICE = `
HOÁ ĐƠN BÁN HÀNG
Số hoá đơn: 000123 - Ngày 12/11/2024
Khách hàng: Công ty TNHH Thương mại Minh Phát
Địa chỉ giao hàng: 12 Lê Lợi, Quận 1, TP. Hồ Chí Minh
Mặt hàng: Bàn phím cơ, chuột không dây, màn hình 24 inch, cáp HDMI loại tốt
Thành tiền: 12.450.000 đồng (đã bao gồm thuế giá trị gia tăng)
Hình thức thanh toán: chuyển khoản ngân hàng trong vòng 7 ngày kể từ ngày nhận hàng
Cảm ơn quý khách đã mua hàng, hẹn gặp lại quý khách trong những lần mua sắm tiếp theo.
`.trim();
