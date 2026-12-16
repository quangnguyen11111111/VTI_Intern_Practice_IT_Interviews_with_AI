# Hiệu chuẩn điểm Fit (F-17)

> File sinh tự động bởi `npm run metrics:fit-calibration -- --set` / `-- --report`. Không sửa tay.

Bộ dữ liệu: `src/scripts/fit-calibration-set.ts`, 6 JD × 3 CV = 18 cặp. Engine `FIT-v2.7`, band: STRONG ≥ 75, MODERATE ≥ 55, STRETCH ≥ 35.

**Nguồn nhãn (đọc trước khi dùng số):**
- *Nhãn nháp*: `draftScore` do **Claude** soạn cùng lúc với JD/CV, không nhìn điểm engine. Đây **không** phải nhãn người: chỉ cho biết engine có khớp với giả định khi soạn bộ dữ liệu hay không.
- *Nhãn người*: 36 điểm từ 2 người chấm (nguoi_cham_2, nguoi_cham_3), file `fit-calibration-human-ratings.csv`.

## Bóc tách bằng AI (gemini-3.8-flash): 18/18 cặp, FitPolicy v1

> ⚠️ 1 cặp có CV hoặc JD rơi về LEXICAL dù chạy chế độ AI (xem cột "Bóc tách").

**So với nhãn nháp (Claude)** (18 cặp)

| Chỉ số | Giá trị | Cách đọc |
|---|--:|---|
| MAE (điểm) | 7.7 | Engine lệch nhãn trung bình bao nhiêu điểm |
| Lệch có dấu (engine − nhãn) | +3.6 | Dương: engine chấm cao hơn người |
| Spearman | 0.93 | Thứ hạng engine giống thứ hạng nhãn (1 = y hệt) |
| Trùng band (suy từ điểm) | 89% | Cùng STRONG / MODERATE / STRETCH / MISMATCH |
| Trùng band (band hiển thị) | 67% | Band trên báo cáo Fit, đã hạ bậc khi có blocker |
| Đúng thứ tự trong cùng JD | 18/18 (100%) | Hai CV cùng JD, nhãn chênh ≥ 10 điểm |
| Lệch giữa người chấm | n/a (cần ≥ 2 người / cặp) | Mức nhiễu sàn, engine khó tốt hơn mức này |

**So với nhãn người** (18 cặp)

| Chỉ số | Giá trị | Cách đọc |
|---|--:|---|
| MAE (điểm) | 6.9 | Engine lệch nhãn trung bình bao nhiêu điểm |
| Lệch có dấu (engine − nhãn) | -0.2 | Dương: engine chấm cao hơn người |
| Spearman | 0.91 | Thứ hạng engine giống thứ hạng nhãn (1 = y hệt) |
| Trùng band (suy từ điểm) | 78% | Cùng STRONG / MODERATE / STRETCH / MISMATCH |
| Trùng band (band hiển thị) | 72% | Band trên báo cáo Fit, đã hạ bậc khi có blocker |
| Đúng thứ tự trong cùng JD | 18/18 (100%) | Hai CV cùng JD, nhãn chênh ≥ 10 điểm |
| Lệch giữa người chấm | 6.9 | Mức nhiễu sàn, engine khó tốt hơn mức này |

## Bóc tách LEXICAL (dự phòng, 0 token): 18/18 cặp, FitPolicy v1

**So với nhãn nháp (Claude)** (18 cặp)

| Chỉ số | Giá trị | Cách đọc |
|---|--:|---|
| MAE (điểm) | 13.2 | Engine lệch nhãn trung bình bao nhiêu điểm |
| Lệch có dấu (engine − nhãn) | -10.7 | Dương: engine chấm cao hơn người |
| Spearman | 0.91 | Thứ hạng engine giống thứ hạng nhãn (1 = y hệt) |
| Trùng band (suy từ điểm) | 50% | Cùng STRONG / MODERATE / STRETCH / MISMATCH |
| Trùng band (band hiển thị) | 33% | Band trên báo cáo Fit, đã hạ bậc khi có blocker |
| Đúng thứ tự trong cùng JD | 18/18 (100%) | Hai CV cùng JD, nhãn chênh ≥ 10 điểm |
| Lệch giữa người chấm | n/a (cần ≥ 2 người / cặp) | Mức nhiễu sàn, engine khó tốt hơn mức này |

**So với nhãn người** (18 cặp)

| Chỉ số | Giá trị | Cách đọc |
|---|--:|---|
| MAE (điểm) | 17.7 | Engine lệch nhãn trung bình bao nhiêu điểm |
| Lệch có dấu (engine − nhãn) | -14.4 | Dương: engine chấm cao hơn người |
| Spearman | 0.83 | Thứ hạng engine giống thứ hạng nhãn (1 = y hệt) |
| Trùng band (suy từ điểm) | 44% | Cùng STRONG / MODERATE / STRETCH / MISMATCH |
| Trùng band (band hiển thị) | 28% | Band trên báo cáo Fit, đã hạ bậc khi có blocker |
| Đúng thứ tự trong cùng JD | 18/18 (100%) | Hai CV cùng JD, nhãn chênh ≥ 10 điểm |
| Lệch giữa người chấm | 6.9 | Mức nhiễu sàn, engine khó tốt hơn mức này |

## Từng cặp

| Cặp | JD | Loại | Nhãn nháp | Nhãn người (TB) | AI: điểm / band | Bóc tách | LEXICAL: điểm / band |
|---|---|---|---|---|---|---|---|
| FC01 | JD-FE-J | STRONG_MATCH | 85 STRONG | 97 STRONG | 97 STRONG | JD AI / CV AI | 68 MODERATE |
| FC02 | JD-FE-J | TRANSFERABLE | 58 MODERATE | 49 STRETCH | 79 STRONG | JD AI / CV AI | 59 MODERATE |
| FC03 | JD-FE-J | SKILL_STUFFING | 28 MISMATCH | 28 MISMATCH | 28 MISMATCH (blocker) | JD AI / CV LEXICAL | 32 MISMATCH |
| FC04 | JD-FE-S | STRONG_MATCH | 90 STRONG | 98 STRONG | 87 STRONG | JD AI / CV AI | 61 MODERATE |
| FC05 | JD-FE-S | UNDER_SENIORITY | 45 STRETCH | 47 STRETCH | 48 STRETCH | JD AI / CV AI | 50 MISMATCH |
| FC06 | JD-FE-S | CROSS_ROLE | 22 MISMATCH | 14 MISMATCH | 13 MISMATCH (blocker) | JD AI / CV AI | 10 MISMATCH |
| FC07 | JD-BE-J | STRONG_MATCH | 88 STRONG | 97 STRONG | 100 STRONG | JD AI / CV AI | 67 MODERATE |
| FC08 | JD-BE-J | TRANSFERABLE | 55 MODERATE | 53 STRETCH | 61 STRETCH (blocker) | JD AI / CV AI | 48 MISMATCH |
| FC09 | JD-BE-J | CROSS_ROLE | 35 STRETCH | 35 STRETCH | 49 MISMATCH (blocker) | JD AI / CV AI | 46 MISMATCH |
| FC10 | JD-BE-S | STRONG_MATCH | 92 STRONG | 98 STRONG | 91 STRONG | JD AI / CV AI | 67 MODERATE |
| FC11 | JD-BE-S | TRANSFERABLE | 52 STRETCH | 60 MODERATE | 53 MISMATCH (blocker) | JD AI / CV AI | 48 MISMATCH |
| FC12 | JD-BE-S | MISMATCH | 15 MISMATCH | 22 MISMATCH | 12 MISMATCH (blocker) | JD AI / CV AI | 17 MISMATCH |
| FC13 | JD-QA-J | STRONG_MATCH | 88 STRONG | 97 STRONG | 94 STRONG | JD AI / CV AI | 65 MODERATE |
| FC14 | JD-QA-J | MISMATCH | 25 MISMATCH | 19 MISMATCH | 12 MISMATCH (blocker) | JD AI / CV AI | 15 MISMATCH |
| FC15 | JD-QA-J | CROSS_ROLE | 42 STRETCH | 51 STRETCH | 34 MISMATCH (blocker) | JD AI / CV AI | 17 MISMATCH |
| FC16 | JD-QA-S | STRONG_MATCH | 88 STRONG | 98 STRONG | 96 STRONG | JD AI / CV AI | 58 MODERATE |
| FC17 | JD-QA-S | UNDER_SENIORITY | 32 MISMATCH | 34 MISMATCH | 32 MISMATCH (blocker) | JD AI / CV AI | 28 MISMATCH |
| FC18 | JD-QA-S | TRANSFERABLE | 55 MODERATE | 71 MODERATE | 73 STRETCH (blocker) | JD AI / CV AI | 47 MISMATCH |

## Lý do của nhãn nháp

- **FC01** (85): 1,5 năm React + TypeScript + Redux trong dự án thật, có responsive và Jest: đủ MUST, gần đủ NICE.
- **FC02** (58): 1 năm frontend bằng Vue.js: JavaScript, HTML/CSS, Git đủ; React chưa có nhưng chuyển được nhanh.
- **FC03** (28): Mới tốt nghiệp, mục Kỹ năng liệt kê React / TS / Redux nhưng kinh nghiệm duy nhất là đồ án Java desktop.
- **FC04** (90): 7 năm frontend, 5 năm React + TS, Redux/Zustand, Jest + RTL, Next.js, dẫn nhóm, có fintech.
- **FC05** (45): Kỹ năng React + TS + Redux + Jest đúng, nhưng chỉ 2 năm kinh nghiệm, chưa mentoring: thiếu thâm niên rõ.
- **FC06** (22): Backend Java 7 năm, frontend chỉ jQuery cũ; không React / TS / test frontend.
- **FC07** (88): 1,5 năm Node.js + Express + MongoDB cho thương mại điện tử, có Jest, Docker, Redis.
- **FC08** (55): Backend 1 năm bằng Java Spring Boot + MySQL, REST, Git: nền tảng đúng, khác ngôn ngữ (thiếu Node / Express).
- **FC09** (35): Frontend React 1 năm, Node.js chỉ ở dự án cá nhân nhỏ; có Git, JS, biết gọi REST.
- **FC10** (92): 8 năm Java Spring Boot, microservices ngân hàng, Kafka, PostgreSQL, system design, Kubernetes, mentoring.
- **FC11** (52): 6 năm backend microservices + RabbitMQ + PostgreSQL + AWS, nhưng bằng Node.js, không Java / Spring; thương mại điện tử.
- **FC12** (15): Sinh viên mới tốt nghiệp, Java + Spring Boot ở đồ án, không microservices / Kafka / kinh nghiệm đi làm.
- **FC13** (88): 1,5 năm tester thủ công, thiết kế test case, Postman, Jira, SQL, ISTQB, Scrum; lĩnh vực y tế.
- **FC14** (25): Mới tốt nghiệp, chưa đi làm kiểm thử; chỉ có unit test trong đồ án và liệt kê Jira.
- **FC15** (42): Frontend dev có viết test E2E bằng Cypress và dùng Postman, nhưng không có kinh nghiệm thiết kế test case / Jira / SQL.
- **FC16** (88): 6 năm kiểm thử (4 năm automation Selenium Java), API automation, Jenkins, JMeter, dẫn nhóm, logistics.
- **FC17** (32): 4 năm kiểm thử thủ công, Postman; Selenium chỉ mới học khoá online; không CI/CD, không JMeter.
- **FC18** (55): 3 năm automation Cypress + JavaScript, API test, GitHub Actions; thiếu JMeter, thâm niên hơi thiếu, chưa dẫn nhóm.

## AI so với LEXICAL

18 cặp có cả hai. Điểm TB: AI 58.8, LEXICAL 44.6; Spearman giữa hai bản: 0.93.
