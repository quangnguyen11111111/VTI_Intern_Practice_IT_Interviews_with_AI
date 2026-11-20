// Tác dụng: Script phụ trợ (chạy tay).
// Dữ liệu mẫu dùng chung cho các script benchmark Ollama.

export const SAMPLE_CV = `NGUYEN VAN A - Backend Developer
Email: a.nguyen@example.com | Phone: 0912345678

SUMMARY
Backend developer with 3 years of experience building REST APIs and microservices using Node.js and TypeScript.

SKILLS
- Languages: JavaScript, TypeScript, Python, SQL
- Frameworks: Node.js, Express, NestJS, React
- Databases: MongoDB, PostgreSQL, Redis
- DevOps: Docker, GitHub Actions, AWS (EC2, S3), Nginx
- Others: Git, Jest, REST API, Microservices, RabbitMQ

EXPERIENCE
Backend Developer - ABC Tech (2023 - Present)
- Designed and built microservices with NestJS and MongoDB serving 200k users/month.
- Reduced API latency by 40% by introducing Redis caching and query optimisation.
- Set up CI/CD pipeline with GitHub Actions and Docker, deploying to AWS EC2.

Junior Developer - XYZ Software (2021 - 2023)
- Developed REST APIs with Express and PostgreSQL for an e-commerce platform.
- Wrote unit tests with Jest, increasing coverage from 35% to 80%.
- Integrated payment gateways (VNPay, Momo).

PROJECTS
Real-time Chat App - Node.js, Socket.IO, Redis, React. Role: Fullstack developer.
Built a chat app supporting 1k concurrent connections with message persistence in MongoDB.

Interview Practice Platform - TypeScript, Express, MongoDB, Docker. Role: Backend lead.
AI-powered platform for generating and evaluating interview questions.

EDUCATION
Bachelor of Software Engineering - Hanoi University of Science and Technology (2021)

CERTIFICATIONS
AWS Certified Cloud Practitioner (2023)`;

export const SAMPLE_JD = `Senior Backend Engineer (Node.js) - Fintech company - Hanoi / Hybrid - Full-time

About us: We build a digital payment platform serving millions of users in Vietnam.

Responsibilities:
- Design, develop and maintain scalable backend services using Node.js and TypeScript.
- Build and optimise RESTful APIs and event-driven microservices.
- Work with product team to define technical requirements.
- Review code and mentor junior developers.
- Monitor and improve system performance and reliability.

Requirements:
- At least 3 years of experience with Node.js and TypeScript (required).
- Strong knowledge of MongoDB or PostgreSQL (must have).
- Experience with Redis, message queues (RabbitMQ or Kafka).
- Solid understanding of Docker and CI/CD pipelines.
- Good English communication skills.
- Bachelor degree in Computer Science or related field.

Nice to have:
- Experience with AWS or GCP.
- Knowledge of Kubernetes.
- Experience in fintech / payment domain is a plus.

Benefits:
- Competitive salary up to 3000 USD.
- 13th month salary, performance bonus.
- Premium health insurance.
- 15 days annual leave.`;

export const SAMPLE_ANSWERS = [
  'Event loop trong Node.js xử lý các tác vụ bất đồng bộ qua các phase: timers, pending callbacks, poll, check, close. Microtask như Promise được chạy sau mỗi phase. Nhờ đó Node xử lý I/O non-blocking trên một thread.',
  'Tôi sẽ dùng index phù hợp, kiểm tra query bằng explain(), tránh N+1 query, dùng projection để giảm dữ liệu trả về và cache kết quả hay dùng bằng Redis với TTL hợp lý.',
  'Dùng Redis làm cache theo pattern cache-aside: đọc cache trước, nếu miss thì đọc DB rồi ghi vào cache. Khi update thì xoá key cache để tránh dữ liệu cũ.',
  'Microservices giúp scale độc lập và deploy riêng từng service, nhưng phức tạp hơn về network, distributed transaction và monitoring. Có thể dùng saga pattern và message queue như RabbitMQ.',
  'Tôi chưa có nhiều kinh nghiệm với phần này nhưng sẽ dùng Docker multi-stage build và GitHub Actions để build, test và deploy tự động.',
];

export const FALLBACK_SKILL_CODES = [
  'JAVASCRIPT', 'TYPESCRIPT', 'PYTHON', 'JAVA', 'SQL', 'NODEJS', 'EXPRESS', 'NESTJS', 'REACT', 'MONGODB',
  'POSTGRESQL', 'MYSQL', 'REDIS', 'DOCKER', 'KUBERNETES', 'AWS', 'GCP', 'GIT', 'JEST', 'REST_API',
  'MICROSERVICES', 'RABBITMQ', 'KAFKA', 'CI_CD', 'NGINX', 'SOCKET_IO',
];
