# `src/services/fit/rules/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** 11 luật kiểm tra chất lượng CV (cv-r01 … cv-r11). Mỗi luật một file.

**Quy ước đặt tên:** `cv-rXX-mo-ta-luat.ts`, đăng ký trong `index.ts`.

## Các file

| File | Tác dụng |
|---|---|
| [`cv-r01-missing-skills-section.ts`](cv-r01-missing-skills-section.ts) | Luật CV-R01: CV không có mục Kỹ năng (Skills) rõ ràng. |
| [`cv-r02-skill-not-demonstrated.ts`](cv-r02-skill-not-demonstrated.ts) | Luật CV-R02: kỹ năng chỉ được liệt kê ở mục Skills, không thấy dùng trong Kinh nghiệm/Dự án. |
| [`cv-r03-unquantified-bullets.ts`](cv-r03-unquantified-bullets.ts) | Luật CV-R03: dưới 30% gạch đầu dòng kinh nghiệm có kết quả đo được bằng số. |
| [`cv-r04-must-skill-missing-in-skills-section.ts`](cv-r04-must-skill-missing-in-skills-section.ts) | Luật CV-R04: kỹ năng BẮT BUỘC của JD có dùng trong Kinh nghiệm nhưng thiếu ở mục Skills. |
| [`cv-r05-skill-label-mismatch.ts`](cv-r05-skill-label-mismatch.ts) | Luật CV-R05: CV viết tên kỹ năng khác cách JD viết (nên đổi cho khớp). |
| [`cv-r06-unexplained-gap.ts`](cv-r06-unexplained-gap.ts) | Luật CV-R06: khoảng trống công việc hơn 12 tháng không giải thích. |
| [`cv-r07-missing-portfolio-link.ts`](cv-r07-missing-portfolio-link.ts) | Luật CV-R07: CV lập trình viên không có link GitHub/portfolio. |
| [`cv-r08-no-text-layer.ts`](cv-r08-no-text-layer.ts) | Luật CV-R08: file CV không có lớp chữ (CV dạng ảnh). |
| [`cv-r09-missing-years-for-required-skill.ts`](cv-r09-missing-years-for-required-skill.ts) | Luật CV-R09: JD yêu cầu số năm cho một kỹ năng nhưng CV không ghi. |
| [`cv-r10-too-long-for-experience.ts`](cv-r10-too-long-for-experience.ts) | Luật CV-R10: CV dài hơn 2 trang trong khi kinh nghiệm dưới 3 năm. |
| [`cv-r11-mostly-missing-must-haves.ts`](cv-r11-mostly-missing-must-haves.ts) | Luật CV-R11: hơn 60% yêu cầu BẮT BUỘC của JD không có kỹ năng tương ứng trong CV. |
| [`index.ts`](index.ts) | Danh sách các luật lint CV. |
| [`types.ts`](types.ts) | Kiểu dữ liệu cho luật lint. |
