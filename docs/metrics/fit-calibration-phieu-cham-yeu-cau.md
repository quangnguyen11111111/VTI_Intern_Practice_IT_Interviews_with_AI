# Phiếu chấm từng yêu cầu JD (FITJ-2)

Với mỗi cặp, đọc CV rồi cho **mỗi yêu cầu của JD một mức** dưới đây. Chấm độc lập, không xem điểm của hệ thống. Ghi vào file CSV mẫu đi kèm (`fit-calibration-requirement-ratings.template.csv`): cột `rater` là tên viết tắt của anh/chị, cột `level` là một trong các mã sau. Mọi tên người, công ty là giả.

| Mức | Khi nào |
|---|---|
| `DU` | CV có bằng chứng dùng thật kỹ năng / kinh nghiệm này (trong công việc, dự án), đủ số năm nếu JD đòi. |
| `MOT_PHAN` | Đúng kỹ năng nhưng chưa đủ: thiếu số năm, chỉ học / dự án nhỏ, hoặc chỉ liệt kê ở mục Kỹ năng. |
| `CHUYEN_DOI` | Chưa có đúng kỹ năng, nhưng có kỹ năng tương đương chuyển sang được (vd Vue.js cho yêu cầu React). |
| `KHONG_CO` | Không có gì liên quan. |
| `KHONG_XET` | CV không thể chứng minh có hay không (kỹ năng mềm, thái độ). Không tính vào phép so. |

## JD-FE-J: Frontend Developer (Junior) - React

```text
Vị trí: Frontend Developer (Junior)
Công ty: Công ty phần mềm Sao Mai (giả lập)

Mô tả công việc:
- Phát triển giao diện web cho hệ thống quản lý bán hàng bằng ReactJS.
- Chuyển thiết kế Figma thành component, đảm bảo responsive trên mobile.
- Gọi REST API, xử lý trạng thái loading / lỗi.

Yêu cầu bắt buộc:
- Tối thiểu 1 năm kinh nghiệm với JavaScript và ReactJS.
- Nắm vững HTML, CSS.
- Sử dụng Git trong làm việc nhóm.

Ưu tiên:
- TypeScript, Redux.
- Kinh nghiệm làm responsive design.
- Biết viết unit test với Jest.
```

| Mã | Yêu cầu (bản bóc tách) | Mức JD |
|---|---|---|
| REQ-01 | Tối thiểu 1 năm kinh nghiệm với JavaScript và ReactJS. | MUST |
| REQ-02 | Nắm vững HTML, CSS. | MUST |
| REQ-03 | Sử dụng Git trong làm việc nhóm. | MUST |
| REQ-04 | TypeScript, Redux. | PLUS |
| REQ-05 | Kinh nghiệm làm responsive design. | PLUS |
| REQ-06 | Biết viết unit test với Jest. | PLUS |

### Cặp FC01 (JD JD-FE-J)

```text
Trần Minh Anh - Frontend Developer
Email: ung.vien.01@example.com

Kinh nghiệm làm việc
Frontend Developer - Công ty Giải pháp Số Đông Á (06/2023 - nay)
- Phát triển trang quản lý đơn hàng bằng ReactJS và TypeScript cho hơn 200 cửa hàng.
- Quản lý trạng thái dùng chung bằng Redux Toolkit, gọi REST API bằng Axios.
- Chuyển thiết kế Figma thành giao diện responsive bằng HTML, CSS và TailwindCSS.
- Viết unit test cho các component form bằng Jest và React Testing Library.
- Làm việc nhóm qua Git (GitLab), review merge request.

Dự án cá nhân
Ứng dụng ghi chú (ReactJS, JavaScript, LocalStorage), triển khai trên Vercel.

Kỹ năng
JavaScript, TypeScript, ReactJS, Redux, HTML, CSS, TailwindCSS, Git, Jest

Học vấn
Đại học Công nghệ Thông tin, ngành Kỹ thuật phần mềm, tốt nghiệp 2023.
```

### Cặp FC02 (JD JD-FE-J)

```text
Lê Thu Hà - Frontend Developer

Kinh nghiệm làm việc
Frontend Developer - Công ty Phần mềm Hoa Sen (01/2024 - nay)
- Xây dựng trang quản trị nội dung bằng Vue.js 3 và JavaScript.
- Dựng layout responsive bằng HTML, CSS (Flexbox, Grid) theo thiết kế Figma.
- Gọi REST API, xử lý phân trang và lọc dữ liệu.
- Quản lý mã nguồn bằng Git, làm việc theo Scrum.

Kỹ năng
JavaScript, Vue.js, HTML, CSS, Git, Figma

Học vấn
Cao đẳng Công nghệ Thủ Đức, ngành Công nghệ thông tin, tốt nghiệp 2023.
```

### Cặp FC03 (JD JD-FE-J)

```text
Phạm Quốc Bảo - Sinh viên mới tốt nghiệp

Mục tiêu nghề nghiệp
Trở thành Frontend Developer.

Dự án
Đồ án tốt nghiệp: phần mềm quản lý thư viện (Java Swing, MySQL), nhóm 3 người, em phụ trách màn hình mượn trả sách.

Kỹ năng
ReactJS, TypeScript, Redux, Next.js, JavaScript, HTML, CSS, Git

Học vấn
Đại học Kinh tế Kỹ thuật, ngành Hệ thống thông tin, tốt nghiệp 2025.
```

### Cặp FC19 (JD JD-FE-J)

```text
Đoàn Gia Huy - Frontend Developer

Kinh nghiệm làm việc
Frontend Developer - Công ty Giải pháp Doanh nghiệp Tân Á (07/2023 - nay)
- Phát triển màn hình quản lý kho bằng Angular 16 và TypeScript, dùng RxJS xử lý luồng dữ liệu.
- Dựng giao diện responsive bằng HTML, SCSS theo thiết kế Figma.
- Gọi REST API qua HttpClient, xử lý trạng thái loading và thông báo lỗi.
- Viết unit test bằng Jest cho service và pipe.
- Làm việc nhóm qua Git, tạo pull request và review chéo.

Kỹ năng
Angular, TypeScript, JavaScript, RxJS, HTML, SCSS, Jest, Git

Học vấn
Đại học Công nghiệp, ngành Công nghệ thông tin, tốt nghiệp 2023.
```

### Cặp FC20 (JD JD-FE-J)

```text
Vũ Ngọc Diệp - Frontend Developer (Intern)

Kinh nghiệm làm việc
Thực tập sinh Frontend - Công ty Công nghệ Bến Thành (01/2025 - 06/2025)
- Làm các màn hình đăng nhập, giỏ hàng cho website bán đồ gia dụng bằng ReactJS và JavaScript.
- Chuyển thiết kế Figma thành component, chỉnh responsive cho điện thoại.
- Gọi REST API bằng Axios, hiển thị trạng thái loading.
- Dùng Git theo quy trình nhánh của nhóm.

Dự án cá nhân
- Trang tra cứu thời tiết (ReactJS, OpenWeather API), triển khai trên Netlify.
- Ứng dụng quản lý chi tiêu (ReactJS, Context API, LocalStorage).

Kỹ năng
JavaScript, ReactJS, HTML, CSS, Git, Figma

Học vấn
Đại học Sư phạm Kỹ thuật, ngành Công nghệ thông tin, tốt nghiệp 2025.
```

## JD-FE-S: Senior Frontend Engineer - React / TypeScript

```text
Vị trí: Senior Frontend Engineer
Công ty: Công ty fintech Bình Minh (giả lập)

Mô tả công việc:
- Dẫn dắt phát triển ứng dụng web ngân hàng số bằng React và TypeScript.
- Thiết kế kiến trúc state management, tối ưu hiệu năng render.
- Review code, hướng dẫn các bạn junior.

Yêu cầu bắt buộc:
- Tối thiểu 5 năm kinh nghiệm phát triển frontend, trong đó 3 năm với ReactJS.
- Thành thạo TypeScript.
- Kinh nghiệm quản lý trạng thái với Redux hoặc Zustand.
- Viết test với Jest và React Testing Library.
- Có kinh nghiệm mentoring, code review.

Ưu tiên:
- Next.js, server-side rendering.
- CI/CD với GitHub Actions.
- Accessibility (WCAG).
- Kinh nghiệm lĩnh vực fintech / ngân hàng.
```

| Mã | Yêu cầu (bản bóc tách) | Mức JD |
|---|---|---|
| REQ-01 | Tối thiểu 5 năm kinh nghiệm phát triển frontend, trong đó 3 năm với ReactJS. | MUST |
| REQ-02 | Thành thạo TypeScript. | MUST |
| REQ-03 | Kinh nghiệm quản lý trạng thái với Redux hoặc Zustand. | MUST |
| REQ-04 | Viết test với Jest và React Testing Library. | MUST |
| REQ-05 | Có kinh nghiệm mentoring, code review. | MUST |
| REQ-06 | Next.js, server-side rendering. | PLUS |
| REQ-07 | CI/CD với GitHub Actions. | PLUS |
| REQ-08 | Accessibility (WCAG). | PLUS |
| REQ-09 | Kinh nghiệm lĩnh vực fintech / ngân hàng. | PLUS |

### Cặp FC04 (JD JD-FE-S)

```text
Nguyễn Hoàng Long - Senior Frontend Engineer

Kinh nghiệm làm việc
Senior Frontend Engineer - Công ty Thanh toán Việt Tín (2021 - nay)
- Dẫn dắt nhóm 5 frontend xây dựng ứng dụng ví điện tử bằng React, TypeScript và Next.js (SSR).
- Thiết kế lại kiến trúc state management từ Redux sang Zustand cho các màn hình giao dịch, giảm 40% số lần render.
- Thiết lập chuẩn test với Jest và React Testing Library, độ phủ 85%.
- Review code hằng ngày, mentoring 3 bạn junior.
- Cấu hình pipeline GitHub Actions chạy lint, test, build.

Frontend Developer - Công ty Phần mềm Mặt Trời (2018 - 2021)
- Phát triển dashboard quản trị bằng ReactJS và Redux.
- Làm giao diện đạt chuẩn accessibility WCAG 2.1 AA.

Kỹ năng
React, TypeScript, Next.js, Redux, Zustand, Jest, React Testing Library, GitHub Actions, Accessibility

Học vấn
Đại học Bách khoa, ngành Khoa học máy tính, tốt nghiệp 2018.
```

### Cặp FC05 (JD JD-FE-S)

```text
Võ Thanh Tâm - Frontend Developer

Kinh nghiệm làm việc
Frontend Developer - Công ty Công nghệ Ánh Dương (2024 - nay)
- Phát triển màn hình đặt vé bằng ReactJS và TypeScript.
- Quản lý trạng thái giỏ hàng bằng Redux Toolkit.
- Viết test cho component bằng Jest và React Testing Library.

Thực tập sinh Frontend - Công ty Phần mềm Biển Xanh (2023)
- Làm landing page bằng HTML, CSS, JavaScript.

Kỹ năng
ReactJS, TypeScript, Redux, Jest, HTML, CSS, Git

Học vấn
Đại học Khoa học Tự nhiên, ngành Công nghệ thông tin, tốt nghiệp 2024.
```

### Cặp FC06 (JD JD-FE-S)

```text
Đặng Văn Hùng - Backend Developer

Kinh nghiệm làm việc
Backend Developer - Công ty Phần mềm Tài chính Kim Long (2018 - nay)
- Phát triển API thanh toán bằng Java Spring Boot, Oracle.
- Tối ưu truy vấn SQL cho báo cáo cuối ngày.
- Thỉnh thoảng sửa giao diện trang quản trị cũ viết bằng jQuery và JSP.

Kỹ năng
Java, Spring Boot, Oracle, SQL, jQuery, Git, Linux

Học vấn
Đại học Giao thông Vận tải, ngành Công nghệ thông tin, tốt nghiệp 2017.
```

### Cặp FC21 (JD JD-FE-S)

```text
Trịnh Quang Khải - Senior Frontend Developer

Kinh nghiệm làm việc
Senior Frontend Developer - Ngân hàng TMCP Đông Phương (2021 - nay)
- Dẫn nhóm 4 người phát triển cổng internet banking bằng Angular và TypeScript.
- Thiết kế quản lý trạng thái bằng NgRx, tách module tải chậm để giảm 40% thời gian tải trang đầu.
- Viết unit test bằng Jasmine / Karma, review code và hướng dẫn thành viên mới.
Frontend Developer - Công ty Phần mềm Gia Định (2019 - 2021)
- Phát triển ứng dụng quản lý nhân sự bằng Angular, TypeScript.

Dự án cá nhân
Trang portfolio cá nhân bằng React và Next.js (2025).

Kỹ năng
Angular, TypeScript, NgRx, RxJS, Jasmine, Karma, React (cơ bản), Next.js (cơ bản), Git

Học vấn
Đại học Bách khoa, ngành Khoa học máy tính, tốt nghiệp 2019.
```

### Cặp FC22 (JD JD-FE-S)

```text
Hồ Thanh Tùng - Fullstack Developer

Kinh nghiệm làm việc
Frontend Developer - Công ty Thương mại Điện tử Cửu Long (2024 - nay)
- Xây dựng trang quản lý khuyến mãi bằng React, TypeScript và Redux Toolkit.
- Viết test component bằng Jest và React Testing Library.
Fullstack Developer (PHP) - Công ty Phần mềm Kim Long (2018 - 2024)
- Phát triển website tin tức và bán hàng bằng PHP Laravel, jQuery, MySQL.
- Trưởng nhóm 3 lập trình viên PHP, phân việc và review code.

Kỹ năng
React, TypeScript, Redux, Jest, React Testing Library, PHP, Laravel, jQuery, MySQL, Git

Học vấn
Đại học Cần Thơ, ngành Công nghệ thông tin, tốt nghiệp 2017.
```

## JD-BE-J: Backend Developer (Junior) - Node.js

```text
Vị trí: Backend Developer (Junior)
Công ty: Công ty thương mại điện tử Phương Nam (giả lập)

Mô tả công việc:
- Xây dựng REST API cho hệ thống đặt hàng bằng Node.js và Express.
- Thiết kế schema và truy vấn MongoDB.
- Viết unit test cho các service.

Yêu cầu bắt buộc:
- Tối thiểu 1 năm kinh nghiệm Node.js, Express.
- Kinh nghiệm với MongoDB hoặc một hệ quản trị CSDL SQL.
- Hiểu thiết kế REST API.
- Sử dụng Git.

Ưu tiên:
- Docker.
- Redis.
- Unit test với Jest.
- Kinh nghiệm lĩnh vực thương mại điện tử.
```

| Mã | Yêu cầu (bản bóc tách) | Mức JD |
|---|---|---|
| REQ-01 | Tối thiểu 1 năm kinh nghiệm Node.js, Express. | MUST |
| REQ-02 | Kinh nghiệm với MongoDB hoặc một hệ quản trị CSDL SQL. | MUST |
| REQ-03 | Hiểu thiết kế REST API. | MUST |
| REQ-04 | Sử dụng Git. | MUST |
| REQ-05 | Docker. | PLUS |
| REQ-06 | Redis. | PLUS |
| REQ-07 | Unit test với Jest. | PLUS |
| REQ-08 | Kinh nghiệm lĩnh vực thương mại điện tử. | PLUS |

### Cặp FC07 (JD JD-BE-J)

```text
Hoàng Gia Huy - Backend Developer

Kinh nghiệm làm việc
Backend Developer - Công ty Bán lẻ Trực tuyến Chợ Việt (07/2023 - nay)
- Xây dựng REST API cho giỏ hàng và đặt hàng bằng Node.js, Express và MongoDB.
- Thiết kế schema Mongoose, tạo index cho truy vấn tìm kiếm sản phẩm.
- Dùng Redis cache danh sách sản phẩm, giảm thời gian phản hồi từ 800ms xuống 150ms.
- Viết unit test bằng Jest cho các service đặt hàng.
- Đóng gói service bằng Docker, làm việc nhóm qua Git.

Kỹ năng
Node.js, Express, MongoDB, Redis, Docker, Jest, Git, REST API

Học vấn
Đại học Công nghiệp, ngành Kỹ thuật phần mềm, tốt nghiệp 2023.
```

### Cặp FC08 (JD JD-BE-J)

```text
Bùi Ngọc Lan - Backend Developer

Kinh nghiệm làm việc
Java Developer - Công ty Giải pháp Doanh nghiệp Tân Tiến (2024 - nay)
- Phát triển REST API quản lý kho bằng Java Spring Boot và MySQL.
- Viết truy vấn SQL, thiết kế bảng cho module nhập xuất.
- Viết unit test bằng JUnit, quản lý mã nguồn bằng Git.

Kỹ năng
Java, Spring Boot, MySQL, SQL, REST API, Git

Học vấn
Đại học Mở, ngành Công nghệ thông tin, tốt nghiệp 2023.
```

### Cặp FC09 (JD JD-BE-J)

```text
Trịnh Khánh Linh - Frontend Developer

Kinh nghiệm làm việc
Frontend Developer - Công ty Truyền thông Số Hải Âu (2024 - nay)
- Phát triển giao diện trang tin tức bằng ReactJS, gọi REST API có sẵn.
- Quản lý mã nguồn bằng Git.

Dự án cá nhân
API ghi chú đơn giản bằng Node.js và Express, lưu dữ liệu vào file JSON (học theo khoá học online).

Kỹ năng
JavaScript, ReactJS, HTML, CSS, Node.js, Git

Học vấn
Đại học Sư phạm Kỹ thuật, ngành Công nghệ thông tin, tốt nghiệp 2024.
```

### Cặp FC23 (JD JD-BE-J)

```text
Mai Đức Thịnh - Backend Developer

Kinh nghiệm làm việc
Backend Developer - Công ty Thương mại Điện tử Hưng Thịnh (06/2023 - nay)
- Xây dựng REST API cho chức năng giỏ hàng, đơn hàng bằng Python và Django REST Framework.
- Thiết kế bảng và tối ưu truy vấn PostgreSQL, thêm cache bằng Redis.
- Đóng gói dịch vụ bằng Docker, viết unit test bằng pytest.
- Làm việc với Git, review merge request.

Kỹ năng
Python, Django, Django REST Framework, PostgreSQL, Redis, Docker, pytest, Git

Học vấn
Đại học Khoa học Tự nhiên, ngành Công nghệ thông tin, tốt nghiệp 2023.
```

### Cặp FC24 (JD JD-BE-J)

```text
Cao Minh Nhật - Backend Developer

Khoá học
Bootcamp Lập trình Web Fullstack (3 tháng, 2025).

Dự án
API quản lý công việc (Node.js, Express, MongoDB): đăng ký, đăng nhập, thêm / sửa / xoá công việc.

Kỹ năng
Node.js, Express, MongoDB, Docker, Redis, Kubernetes, Microservices, GraphQL, Kafka, AWS, Git

Học vấn
Cao đẳng Kinh tế Đối ngoại, ngành Quản trị kinh doanh, tốt nghiệp 2022.
```

## JD-BE-S: Senior Backend Engineer - Java / Spring Boot

```text
Vị trí: Senior Backend Engineer (Java)
Công ty: Ngân hàng số Hừng Đông (giả lập)

Mô tả công việc:
- Thiết kế và phát triển hệ thống microservices cho nghiệp vụ thanh toán.
- Xử lý giao dịch bất đồng bộ qua Kafka.
- Tham gia thiết kế hệ thống, hướng dẫn thành viên mới.

Yêu cầu bắt buộc:
- Tối thiểu 5 năm kinh nghiệm Java, Spring Boot.
- Kinh nghiệm kiến trúc microservices.
- Thành thạo PostgreSQL, tối ưu truy vấn và index.
- Kinh nghiệm message queue (Kafka hoặc RabbitMQ).
- Kinh nghiệm system design.

Ưu tiên:
- Kubernetes, Docker.
- AWS.
- Kinh nghiệm lĩnh vực ngân hàng, fintech.
- Mentoring.
```

| Mã | Yêu cầu (bản bóc tách) | Mức JD |
|---|---|---|
| REQ-01 | Tối thiểu 5 năm kinh nghiệm Java, Spring Boot. | MUST |
| REQ-02 | Kinh nghiệm kiến trúc microservices. | MUST |
| REQ-03 | Thành thạo PostgreSQL, tối ưu truy vấn và index. | MUST |
| REQ-04 | Kinh nghiệm message queue (Kafka hoặc RabbitMQ). | MUST |
| REQ-05 | Kinh nghiệm system design. | MUST |
| REQ-06 | Kubernetes, Docker. | PLUS |
| REQ-07 | AWS. | PLUS |
| REQ-08 | Kinh nghiệm lĩnh vực ngân hàng, fintech. | PLUS |
| REQ-09 | Mentoring. | PLUS |

### Cặp FC10 (JD JD-BE-S)

```text
Lý Đức Thịnh - Senior Backend Engineer

Kinh nghiệm làm việc
Senior Backend Engineer - Ngân hàng TMCP Đông Phương (2020 - nay)
- Thiết kế hệ thống microservices thanh toán liên ngân hàng bằng Java 17, Spring Boot, xử lý 2 triệu giao dịch/ngày.
- Xử lý giao dịch bất đồng bộ qua Kafka, áp dụng outbox pattern và idempotency key.
- Tối ưu truy vấn PostgreSQL, thiết kế index và phân vùng bảng giao dịch.
- Chủ trì các buổi system design, mentoring 4 kỹ sư.
- Triển khai trên Kubernetes, Docker.

Backend Developer - Công ty Phần mềm Tài chính Ngân Hà (2016 - 2020)
- Phát triển API core banking bằng Java Spring, PostgreSQL.

Kỹ năng
Java, Spring Boot, Microservices, Kafka, PostgreSQL, Kubernetes, Docker, System Design

Học vấn
Đại học Bách khoa, ngành Công nghệ thông tin, tốt nghiệp 2016.
```

### Cặp FC11 (JD JD-BE-S)

```text
Mai Xuân Phúc - Senior Backend Developer

Kinh nghiệm làm việc
Senior Backend Developer - Công ty Thương mại Điện tử Lạc Hồng (2021 - nay)
- Thiết kế kiến trúc microservices cho hệ thống đơn hàng bằng Node.js (NestJS).
- Giao tiếp giữa các service qua RabbitMQ, xử lý retry và dead-letter queue.
- Thiết kế schema PostgreSQL, tối ưu index cho bảng 50 triệu dòng.
- Triển khai trên AWS (ECS, RDS), đóng gói bằng Docker.

Backend Developer - Công ty Phần mềm Gió Mới (2019 - 2021)
- Xây dựng REST API bằng Node.js, Express, MongoDB.

Kỹ năng
Node.js, NestJS, Microservices, RabbitMQ, PostgreSQL, AWS, Docker, System Design

Học vấn
Đại học FPT, ngành Kỹ thuật phần mềm, tốt nghiệp 2019.
```

### Cặp FC12 (JD JD-BE-S)

```text
Cao Thị Mỹ Duyên - Sinh viên mới tốt nghiệp

Dự án
Đồ án tốt nghiệp: website đặt phòng khách sạn bằng Java Spring Boot và MySQL, nhóm 4 người, em làm phần API đặt phòng.

Kỹ năng
Java, Spring Boot, MySQL, Git, OOP

Học vấn
Học viện Công nghệ Bưu chính Viễn thông, ngành Công nghệ thông tin, tốt nghiệp 2025.
```

### Cặp FC25 (JD JD-BE-S)

```text
Lý Hoàng Phúc - Senior Backend Engineer

Kinh nghiệm làm việc
Senior Backend Engineer - Công ty Logistics Sóng Thần (2021 - nay)
- Thiết kế hệ thống microservices điều phối đơn vận chuyển bằng Kotlin và Spring Boot.
- Xử lý sự kiện bất đồng bộ qua Kafka, bảo đảm xử lý đúng một lần cho cập nhật trạng thái đơn.
- Tối ưu truy vấn PostgreSQL, thiết kế index cho bảng 200 triệu dòng.
- Tham gia thiết kế hệ thống, viết tài liệu kiến trúc, hướng dẫn 2 kỹ sư mới.
Backend Engineer - Công ty Phần mềm Đất Việt (2019 - 2021)
- Phát triển API bằng Kotlin, Spring Boot, triển khai trên Kubernetes.

Kỹ năng
Kotlin, Spring Boot, Kafka, PostgreSQL, Microservices, Kubernetes, Docker, System design

Học vấn
Đại học Bách khoa, ngành Kỹ thuật phần mềm, tốt nghiệp 2019.
```

### Cặp FC26 (JD JD-BE-S)

```text
Đặng Thuỳ Linh - Backend Developer

Kinh nghiệm làm việc
Backend Developer - Công ty Bảo hiểm Số An Phát (2022 - nay)
- Phát triển các microservice quản lý hợp đồng bảo hiểm bằng Java 17 và Spring Boot.
- Gửi và nhận thông điệp giữa các dịch vụ qua RabbitMQ.
- Viết truy vấn và migration cho MySQL.
- Đóng gói dịch vụ bằng Docker.

Kỹ năng
Java, Spring Boot, Microservices, RabbitMQ, MySQL, Docker, Git

Học vấn
Học viện Bưu chính Viễn thông, ngành Công nghệ thông tin, tốt nghiệp 2022.
```

## JD-QA-J: QA / Tester (Junior)

```text
Vị trí: QA Engineer (Junior) - Manual Testing
Công ty: Công ty phần mềm y tế An Khang (giả lập)

Mô tả công việc:
- Phân tích yêu cầu, thiết kế test case cho ứng dụng đặt lịch khám.
- Thực hiện kiểm thử chức năng, kiểm thử hồi quy.
- Ghi nhận và theo dõi lỗi trên Jira.
- Kiểm thử API bằng Postman.

Yêu cầu bắt buộc:
- Tối thiểu 1 năm kinh nghiệm kiểm thử phần mềm.
- Nắm vững kỹ thuật thiết kế test case (phân vùng tương đương, giá trị biên).
- Kinh nghiệm kiểm thử API với Postman.
- Sử dụng Jira.
- Biết SQL cơ bản để kiểm tra dữ liệu.

Ưu tiên:
- Chứng chỉ ISTQB Foundation.
- Biết Selenium.
- Làm việc theo Agile / Scrum.
```

| Mã | Yêu cầu (bản bóc tách) | Mức JD |
|---|---|---|
| REQ-01 | Tối thiểu 1 năm kinh nghiệm kiểm thử phần mềm. | MUST |
| REQ-02 | Nắm vững kỹ thuật thiết kế test case (phân vùng tương đương, giá trị biên). | MUST |
| REQ-03 | Kinh nghiệm kiểm thử API với Postman. | MUST |
| REQ-04 | Sử dụng Jira. | MUST |
| REQ-05 | Biết SQL cơ bản để kiểm tra dữ liệu. | MUST |
| REQ-06 | Chứng chỉ ISTQB Foundation. | PLUS |
| REQ-07 | Biết Selenium. | PLUS |
| REQ-08 | Làm việc theo Agile / Scrum. | PLUS |

### Cặp FC13 (JD JD-QA-J)

```text
Đỗ Thị Hồng Nhung - QA Engineer

Kinh nghiệm làm việc
QA Engineer - Công ty Phần mềm Y tế Thiên Phúc (06/2023 - nay)
- Phân tích yêu cầu và thiết kế test case cho ứng dụng quản lý bệnh án, áp dụng phân vùng tương đương và phân tích giá trị biên.
- Thực hiện kiểm thử chức năng và kiểm thử hồi quy trước mỗi đợt phát hành.
- Kiểm thử API bằng Postman, viết script kiểm tra response.
- Ghi nhận và theo dõi lỗi trên Jira, làm việc theo Scrum.
- Dùng SQL kiểm tra dữ liệu sau thao tác trên giao diện.

Kỹ năng
Test case design, Postman, Jira, SQL, Regression testing, Scrum

Chứng chỉ
ISTQB Foundation Level (2023)

Học vấn
Đại học Công nghệ Thông tin, ngành Hệ thống thông tin, tốt nghiệp 2023.
```

### Cặp FC14 (JD JD-QA-J)

```text
Ngô Thanh Vy - Sinh viên mới tốt nghiệp

Mục tiêu
Mong muốn làm Tester để phát triển sự nghiệp trong ngành phần mềm.

Dự án
Đồ án môn học: ứng dụng quản lý chi tiêu bằng React Native, em viết vài unit test bằng Jest cho hàm tính tổng.

Kỹ năng
Jira, Jest, JavaScript, Microsoft Office

Học vấn
Đại học Nông Lâm, ngành Công nghệ thông tin, tốt nghiệp 2025.
```

### Cặp FC15 (JD JD-QA-J)

```text
Tạ Quang Vinh - Frontend Developer

Kinh nghiệm làm việc
Frontend Developer - Công ty Phần mềm Lam Sơn (2023 - nay)
- Phát triển giao diện đặt lịch hẹn bằng ReactJS.
- Viết test end-to-end bằng Cypress cho luồng đăng nhập và đặt lịch.
- Dùng Postman thử API trước khi ghép giao diện.

Kỹ năng
ReactJS, JavaScript, Cypress, Postman, Git

Học vấn
Đại học Cần Thơ, ngành Kỹ thuật phần mềm, tốt nghiệp 2023.
```

### Cặp FC27 (JD JD-QA-J)

```text
Tạ Phương Thảo - Game Tester

Kinh nghiệm làm việc
Game Tester - Studio Trò chơi Mặt Trời Đỏ (05/2023 - nay)
- Viết test case cho tính năng mới của game nhập vai trên điện thoại, áp dụng giá trị biên cho chỉ số nhân vật.
- Kiểm thử chức năng và kiểm thử hồi quy trước mỗi bản cập nhật.
- Ghi nhận lỗi kèm video, theo dõi trạng thái lỗi trên Trello.

Kỹ năng
Manual testing, Test case design, Regression testing, Trello, Android, iOS

Học vấn
Đại học Văn Lang, ngành Công nghệ thông tin, tốt nghiệp 2023.
```

### Cặp FC28 (JD JD-QA-J)

```text
Kiều Anh Tuấn - Data Analyst

Kinh nghiệm làm việc
Data Analyst - Công ty Bán lẻ Phúc Lộc (2023 - nay)
- Viết truy vấn SQL trên PostgreSQL để tổng hợp doanh số, dựng báo cáo Power BI.
- Kiểm tra số liệu báo cáo mới cùng đội phát triển trong giai đoạn UAT, ghi lỗi số liệu lên Jira.
- Làm việc theo Scrum, tham gia sprint planning.

Kỹ năng
SQL, PostgreSQL, Power BI, Excel, Jira, Scrum

Học vấn
Đại học Kinh tế, ngành Thống kê kinh tế, tốt nghiệp 2022.
```

## JD-QA-S: Senior Automation QA Engineer

```text
Vị trí: Senior Automation QA Engineer
Công ty: Công ty logistics Thuận Phong (giả lập)

Mô tả công việc:
- Xây dựng và duy trì framework kiểm thử tự động cho web và API.
- Tích hợp kiểm thử tự động vào pipeline CI/CD.
- Thực hiện kiểm thử hiệu năng trước mỗi đợt phát hành.
- Dẫn dắt nhóm QA 3-4 người.

Yêu cầu bắt buộc:
- Tối thiểu 4 năm kinh nghiệm kiểm thử, trong đó 3 năm automation.
- Thành thạo Selenium hoặc Cypress.
- Lập trình Java hoặc JavaScript.
- Kinh nghiệm tự động hoá kiểm thử API.
- Tích hợp test vào CI/CD (Jenkins hoặc GitHub Actions).
- Kinh nghiệm kiểm thử hiệu năng với JMeter.

Ưu tiên:
- Docker.
- Kinh nghiệm dẫn dắt nhóm.
- Kinh nghiệm lĩnh vực logistics.
```

| Mã | Yêu cầu (bản bóc tách) | Mức JD |
|---|---|---|
| REQ-01 | Tối thiểu 4 năm kinh nghiệm kiểm thử, trong đó 3 năm automation. | MUST |
| REQ-02 | Thành thạo Selenium hoặc Cypress. | MUST |
| REQ-03 | Lập trình Java hoặc JavaScript. | MUST |
| REQ-04 | Kinh nghiệm tự động hoá kiểm thử API. | MUST |
| REQ-05 | Tích hợp test vào CI/CD (Jenkins hoặc GitHub Actions). | MUST |
| REQ-06 | Kinh nghiệm kiểm thử hiệu năng với JMeter. | MUST |
| REQ-07 | Docker. | PLUS |
| REQ-08 | Kinh nghiệm dẫn dắt nhóm. | PLUS |
| REQ-09 | Kinh nghiệm lĩnh vực logistics. | PLUS |

### Cặp FC16 (JD JD-QA-S)

```text
Phan Anh Tuấn - Senior Automation QA

Kinh nghiệm làm việc
Senior Automation QA - Công ty Vận tải Số Bắc Nam (2021 - nay)
- Xây dựng framework kiểm thử tự động bằng Selenium WebDriver và Java theo Page Object Model cho hệ thống quản lý vận đơn.
- Tự động hoá kiểm thử API bằng RestAssured, tích hợp vào pipeline Jenkins chạy mỗi đêm.
- Kiểm thử hiệu năng bằng JMeter trước mỗi đợt phát hành, phát hiện nút thắt ở API tra cứu vận đơn.
- Dẫn dắt nhóm QA 4 người, phân công và review test case.

QA Engineer - Công ty Phần mềm Hòa Bình (2019 - 2021)
- Kiểm thử thủ công và bắt đầu tự động hoá regression bằng Selenium.

Kỹ năng
Selenium, Java, API testing, Jenkins, JMeter, Docker, Test case design

Học vấn
Đại học Bách khoa, ngành Kỹ thuật máy tính, tốt nghiệp 2019.
```

### Cặp FC17 (JD JD-QA-S)

```text
Lâm Thị Kim Ngân - QA Engineer

Kinh nghiệm làm việc
QA Engineer - Công ty Phần mềm Kế toán Minh Việt (2021 - nay)
- Thiết kế và thực thi test case thủ công cho phần mềm kế toán.
- Kiểm thử API bằng Postman, ghi lỗi trên Jira.
- Kiểm thử hồi quy trước mỗi phiên bản.

Khoá học
Hoàn thành khoá "Selenium WebDriver cơ bản" (online, 2025).

Kỹ năng
Manual testing, Test case design, Postman, Jira, Selenium (đang học)

Học vấn
Đại học Kinh tế Quốc dân, ngành Hệ thống thông tin quản lý, tốt nghiệp 2020.
```

### Cặp FC18 (JD JD-QA-S)

```text
Huỳnh Bảo Ngọc - Automation QA Engineer

Kinh nghiệm làm việc
Automation QA Engineer - Công ty Thương mại Điện tử Sài Gòn Mới (2022 - nay)
- Viết test end-to-end bằng Cypress và JavaScript cho luồng đặt hàng, thanh toán.
- Tự động hoá kiểm thử API bằng Cypress, kiểm tra schema response.
- Tích hợp bộ test vào GitHub Actions, chạy trên mỗi pull request.

Kỹ năng
Cypress, JavaScript, API testing, GitHub Actions, Git

Học vấn
Đại học Tôn Đức Thắng, ngành Kỹ thuật phần mềm, tốt nghiệp 2022.
```

### Cặp FC29 (JD JD-QA-S)

```text
Phan Nhật Minh - Automation QA Lead

Kinh nghiệm làm việc
Automation QA Lead - Công ty Giao vận Nhanh Bắc Nam (2022 - nay)
- Xây dựng framework kiểm thử tự động web và API bằng Playwright và TypeScript.
- Chạy bộ test trong pipeline GitLab CI cho mỗi merge request, báo cáo kết quả tự động.
- Kiểm thử hiệu năng API đặt đơn bằng k6 trước mỗi đợt khuyến mãi lớn.
- Dẫn dắt nhóm QA 3 người, phân công và review kịch bản test.
QA Engineer - Công ty Phần mềm Trường Sơn (2020 - 2022)
- Viết kịch bản kiểm thử tự động bằng Playwright, kiểm thử thủ công khi cần.

Kỹ năng
Playwright, TypeScript, JavaScript, API testing, GitLab CI, k6, Docker, Git

Học vấn
Đại học Công nghệ, ngành Công nghệ thông tin, tốt nghiệp 2020.
```

### Cặp FC30 (JD JD-QA-S)

```text
Ông Thị Mỹ Duyên - QA Engineer

Kinh nghiệm làm việc
QA Engineer - Công ty Phần mềm Quản lý Trường học Tri Thức (2021 - nay)
- Kiểm thử thủ công các màn hình điểm danh, học phí; viết test case trên Excel.
- Ghi lại vài kịch bản đăng nhập bằng Selenium IDE để chạy lại khi kiểm thử hồi quy.
- Ghi lỗi trên Jira.

Kỹ năng
Manual testing, Selenium, Cypress, Appium, JMeter, Jenkins, Docker, Java, Python, Jira

Học vấn
Đại học Mở, ngành Công nghệ thông tin, tốt nghiệp 2020.
```

