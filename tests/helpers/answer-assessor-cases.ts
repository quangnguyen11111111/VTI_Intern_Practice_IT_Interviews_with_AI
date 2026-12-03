// Tác dụng: Bộ câu thử F-01 (30/11/2026) cho cả 45 câu ngân hàng C2: mỗi câu một câu trả lời ĐÚNG nhưng diễn đạt
//   khác đáp án mẫu (kiểu sinh viên nói), và một phát biểu SAI để chèn vào đáp án mẫu ("đủ từ khoá nhưng nói sai").
/*
 * Dùng bởi: tests/interview/answer-assessor-misconception.unit.test.ts.
 * GIỚI HẠN (nói rõ khi báo cáo): bộ câu do Claude soạn, cùng người soạn alias / misconception, nên số đo trên bộ này
 *   lạc quan hơn thực tế (giống vấn đề F-09). Cần thêm câu trả lời thật của sinh viên làm bộ kiểm tra độc lập.
 * paraphrase: câu đúng, cố ý KHÔNG chép nguyên đáp án mẫu, nói theo cách tự nhiên.
 * wrong: một phát biểu sai về một ý chính (đảo khái niệm, hiểu nhầm phổ biến).
 */

export interface AnswerAssessorCase {
  paraphrase: string;
  wrong: string;
}

export const ANSWER_ASSESSOR_CASES: Record<string, AnswerAssessorCase> = {
  // ─────────── FRONTEND · FRESHER ───────────
  'QC-FE-FRESHER-01': {
    paraphrase: 'Props là tham số đầu vào mà component bên ngoài đưa cho component, bên trong không được thay đổi nó. State là bộ nhớ riêng của component, mỗi lần đổi state thì React vẽ lại giao diện. Hai component cạnh nhau muốn dùng chung dữ liệu thì đặt dữ liệu ở component bao ngoài rồi truyền xuống.',
    wrong: 'Ngoài ra state do component cha truyền xuống, còn dữ liệu thì đi từ con lên cha.',
  },
  'QC-FE-FRESHER-02': {
    paraphrase: 'useEffect dùng để làm những việc không phải vẽ giao diện, ví dụ gọi API hay gắn sự kiện, và nó chạy sau khi component hiện ra màn hình. Nếu truyền mảng rỗng thì chỉ chạy lần đầu, có biến trong mảng thì biến đổi mới chạy lại, bỏ mảng đi thì lần render nào cũng chạy. Hàm return bên trong dùng để dọn dẹp, chạy khi component bị gỡ.',
    wrong: 'Lưu ý là mảng rỗng thì effect chạy sau mỗi lần render, không có mảng thì chỉ chạy một lần.',
  },
  'QC-FE-FRESHER-03': {
    paraphrase: 'Key giúp React biết phần tử nào ứng với phần tử nào khi so cây cũ với cây mới. Nếu lấy vị trí trong mảng làm key thì khi chèn hoặc xoá ở giữa, vị trí bị dịch nên React gắn chữ đang gõ sang dòng khác. Tốt nhất lấy mã id của bản ghi từ server, không đổi giữa các lần render.',
    wrong: 'Thật ra dùng index làm key luôn an toàn, hoặc tạo key bằng Math.random() mỗi lần render cũng được.',
  },
  'QC-FE-FRESHER-04': {
    paraphrase: 'Với input controlled em giữ chữ trong state và mỗi lần người dùng gõ thì hàm xử lý sự kiện cập nhật lại state. Vì dữ liệu nằm một chỗ nên em dễ kiểm tra hợp lệ hay đổi định dạng trước khi gửi. Còn uncontrolled thì để chính thẻ input tự nhớ giá trị, khi submit em lấy ra bằng ref, react-hook-form làm kiểu này cho nhanh.',
    wrong: 'Input controlled để DOM giữ giá trị và đọc qua ref, còn uncontrolled thì giá trị nằm trong state.',
  },
  'QC-FE-FRESHER-05': {
    paraphrase: 'Biến var chỉ bị giới hạn trong hàm, còn let với const chỉ sống trong cặp ngoặc nhọn nơi khai báo. Var được kéo lên đầu và mang giá trị undefined, còn dùng let trước dòng khai báo thì báo lỗi. Const không cho gán biến sang giá trị khác, nhưng nếu nó là object thì vẫn đổi được thuộc tính bên trong.',
    wrong: 'Ngoài ra var có phạm vi khối giống let, và object khai báo bằng const thì không sửa được thuộc tính nào.',
  },

  // ─────────── FRONTEND · JUNIOR ───────────
  'QC-FE-JUNIOR-01': {
    paraphrase: 'Đầu tiên em mở Profiler trong React DevTools để xem component nào vẽ lại nhiều và lý do. Thường là do mỗi lần render lại tạo hàm hoặc object mới truyền xuống con, hoặc component cha vẽ lại kéo theo cả cây. Em sửa bằng React.memo cho con, useCallback cho hàm truyền xuống, hoặc tách nhỏ component để state nằm gần chỗ dùng.',
    wrong: 'Không cần đo, cứ bọc tất cả component bằng React.memo và useMemo là hết render lại.',
  },
  'QC-FE-JUNIOR-02': {
    paraphrase: 'Nếu chỉ hai ba component gần nhau cần chung dữ liệu thì em đưa nó lên component cha gần nhất. Những thứ dùng khắp ứng dụng mà ít khi đổi như theme hay thông tin đăng nhập thì em để vào Context, vì Context đổi là mọi chỗ dùng đều vẽ lại. Còn dữ liệu phức tạp, cập nhật liên tục thì em dùng Redux Toolkit hoặc Zustand để component chỉ lấy đúng phần nó cần.',
    wrong: 'Theo em nên luôn dùng Redux cho mọi state, còn Context thì đổi giá trị cũng không render lại component nào.',
  },
  'QC-FE-JUNIOR-03': {
    paraphrase: 'Em giữ ba trạng thái là đang tải, bị lỗi và có dữ liệu, mỗi trạng thái hiện một giao diện riêng như khung chờ hoặc dòng báo lỗi kèm nút thử lại. Trong hàm dọn dẹp của useEffect em huỷ request cũ bằng AbortController để kết quả về muộn không đè lên kết quả mới. Dự án thật em dùng TanStack Query vì nó có sẵn bộ nhớ đệm và tự gọi lại khi lỗi.',
    wrong: 'Phản hồi luôn về đúng thứ tự gửi nên không cần huỷ request cũ.',
  },
  'QC-FE-JUNIOR-04': {
    paraphrase: 'JavaScript chỉ có một luồng, nên trước hết nó chạy xong hết code đồng bộ đang nằm trên stack. Sau đó nó xử lý hàng đợi microtask, tức là các then của Promise, chạy cho tới khi hàng đợi này trống. Rồi mới tới callback của setTimeout, nên dù đặt 0 mili giây thì nó vẫn chạy sau Promise.',
    wrong: 'setTimeout 0 ms thì chạy ngay lập tức, chạy trước cả callback của Promise.',
  },
  'QC-FE-JUNIOR-05': {
    paraphrase: 'Em viết CSS cho màn hình nhỏ trước rồi dùng media query mở rộng cho màn lớn, bố cục bằng flexbox hoặc grid và đơn vị rem. Về truy cập thì em dùng đúng thẻ button, label cho ô nhập, alt cho ảnh. Em thử dùng trang chỉ bằng phím Tab, kiểm tra viền focus nhìn rõ, màu chữ đủ tương phản và chạy Lighthouse.',
    wrong: 'Dùng div bấm được thay button cũng được, nhớ thêm ARIA cho mọi thẻ.',
  },

  // ─────────── FRONTEND · SENIOR ───────────
  'QC-FE-SENIOR-01': {
    paraphrase: 'Em chia code theo từng mảng nghiệp vụ, mỗi mảng chỉ lộ ra một số hàm công khai, đặt chung trong một monorepo bằng Nx. Micro-frontend chỉ đáng khi các team thật sự cần deploy riêng vì nó tốn thêm chi phí lúc chạy. Các team dùng chung bộ component có Storybook và client API sinh từ OpenAPI, còn CI chạy ESLint, kiểm tra kiểu và test, có CODEOWNERS duyệt.',
    wrong: 'Dự án lớn thì luôn dùng micro-frontend cho mỗi team, không cần review hay CI chung.',
  },
  'QC-FE-SENIOR-02': {
    paraphrase: 'Em xem số liệu người dùng thật trên CrUX rồi chạy Lighthouse để biết phần tử lớn nhất là gì và cái gì làm nó chậm. Em giảm lượng JavaScript tải lúc đầu bằng cách tách code theo route và tải sau những phần dưới màn hình. Ảnh đầu trang em đổi sang AVIF đúng kích thước, preload nó, và render HTML sẵn ở server qua CDN.',
    wrong: 'Chỉ cần nhìn điểm Lighthouse là đủ, và nên lazy load luôn ảnh đầu trang để tải nhanh hơn.',
  },
  'QC-FE-SENIOR-03': {
    paraphrase: 'CSR thì trình duyệt tự dựng trang từ bundle, chuyển trang sau đó nhanh nhưng lần đầu người dùng thấy trắng lâu và máy tìm kiếm khó đọc. SSR dựng HTML trên server ở từng lượt truy cập nên dữ liệu luôn mới, đổi lại server phải làm nhiều và trình duyệt còn phải hydrate. SSG dựng trang sẵn lúc build rồi để trên CDN, hợp với trang ít đổi, có thể dựng lại định kỳ bằng ISR.',
    wrong: 'CSR tốt cho SEO hơn SSR, còn SSG hợp với dữ liệu thay đổi liên tục từng giây.',
  },
  'QC-FE-SENIOR-04': {
    paraphrase: 'Em hạn chế tối đa việc chèn HTML thô, nếu bắt buộc thì lọc qua DOMPurify, và bật CSP để chặn script lạ. Token mà để trong localStorage thì script độc nào chèn vào cũng đọc được, còn cookie HttpOnly thì JavaScript không đọc được. Nhưng cookie tự gửi kèm request nên phải đặt SameSite và CSRF token, access token để hạn ngắn và refresh token xoay vòng.',
    wrong: 'React tự chống XSS hoàn toàn nên lưu token trong localStorage là an toàn nhất.',
  },
  'QC-FE-SENIOR-05': {
    paraphrase: 'Em đọc changelog và hướng dẫn chuyển phiên bản, sửa hết cảnh báo ở bản hiện tại rồi chạy codemod. Em nâng theo từng phần nhỏ, mỗi PR dễ review, có feature flag và cho một nhóm người dùng nhỏ dùng trước. Em dựa vào test tự động, test so ảnh giao diện, theo dõi lỗi trên Sentry và luôn có cách quay về bản cũ.',
    wrong: 'Nâng cấp một lần toàn bộ codebase trong một PR lớn cho nhanh, không cần rollback.',
  },

  // ─────────── BACKEND · FRESHER ───────────
  'QC-BE-FRESHER-01': {
    paraphrase: 'GET chỉ để lấy dữ liệu về, gọi bao nhiêu lần dữ liệu trên server cũng không đổi. POST dùng để thêm bản ghi mới, PUT gửi lên nguyên bản ghi để thay hẳn bản cũ, PATCH chỉ gửi vài trường cần sửa, DELETE để xoá. GET, PUT, DELETE gọi lặp lại vẫn ra cùng trạng thái, còn POST gọi hai lần có thể tạo hai bản ghi.',
    wrong: 'Ngoài ra PUT chỉ sửa một phần, PATCH thay toàn bộ, và POST là idempotent nên gọi lại không sao.',
  },
  'QC-BE-FRESHER-02': {
    paraphrase: 'Mã 200 là yêu cầu chạy ổn, 201 là vừa tạo xong bản ghi mới. 400 là dữ liệu gửi lên không hợp lệ, 401 là chưa đăng nhập hoặc token sai, 403 là đã đăng nhập nhưng không đủ quyền, 404 là không có tài nguyên đó. 500 là server gặp lỗi, chỉ ghi chi tiết vào log nội bộ chứ không đưa ra ngoài cho client.',
    wrong: 'Hiểu đơn giản 401 là đã đăng nhập nhưng không có quyền, 403 là chưa đăng nhập.',
  },
  'QC-BE-FRESHER-03': {
    paraphrase: 'Node chạy code JavaScript trên một luồng duy nhất, còn việc đọc file hay gọi mạng thì giao cho libuv làm nền, xong thì callback được xếp hàng chạy tiếp. Nếu có đoạn tính toán nặng hoặc đọc file kiểu đồng bộ thì luồng bị chiếm và các request khác phải đứng chờ. Việc nặng như xử lý ảnh em đẩy sang worker_threads hoặc một hàng đợi job chạy nền.',
    wrong: 'Node.js tạo thread riêng cho mỗi request nên vòng lặp nặng cũng không sao.',
  },
  'QC-BE-FRESHER-04': {
    paraphrase: 'Khoá chính là cột dùng để phân biệt từng dòng, không được để trống và không hai dòng nào giống nhau. Khoá ngoại là cột trỏ sang khoá chính của bảng khác để database không cho lưu dòng trỏ tới bản ghi không tồn tại. Index giống mục lục giúp tìm dòng nhanh mà không quét cả bảng, nhưng tốn thêm chỗ lưu và mỗi lần thêm sửa dữ liệu thì phải cập nhật nó.',
    wrong: 'Khoá chính có thể null, và nên đánh index cho mọi cột vì index làm ghi nhanh hơn.',
  },
  'QC-BE-FRESHER-05': {
    paraphrase: 'Lỗi này xảy ra khi mình ghép thẳng chữ người dùng nhập vào câu SQL, kẻ xấu gõ thêm lệnh vào là database chạy luôn lệnh đó. Cách chống là truyền giá trị qua tham số kiểu $1 hoặc dùng query builder để database hiểu đó chỉ là dữ liệu. Thêm nữa là tài khoản database của ứng dụng chỉ cấp quyền vừa đủ và kiểm tra đầu vào.',
    wrong: 'Dùng ORM thì không bao giờ bị SQL injection, chỉ cần validate đầu vào ở frontend là đủ.',
  },

  // ─────────── BACKEND · JUNIOR ───────────
  'QC-BE-JUNIOR-01': {
    paraphrase: 'Đây là lỗi hai người cùng đọc rồi cùng ghi, người ghi sau đè mất thay đổi của người ghi trước. Em thêm cột version, lúc UPDATE thì kèm điều kiện version vẫn như lúc đọc, nếu không còn khớp thì trả 409 cho người dùng tải lại. Nếu xung đột xảy ra thường xuyên thì em khoá dòng bằng SELECT FOR UPDATE bên trong transaction.',
    wrong: 'Khoá lạc quan là khoá dòng lại bằng SELECT FOR UPDATE, còn khoá bi quan thì không cần transaction.',
  },
  'QC-BE-JUNIOR-02': {
    paraphrase: 'Atomicity nghĩa là các lệnh trong transaction hoặc thành công hết, hoặc lỗi một chỗ là huỷ hết. Consistency là sau transaction các ràng buộc vẫn đúng, còn Isolation quyết định các transaction chạy cùng lúc nhìn thấy dữ liệu của nhau tới đâu, như mức read committed hay serializable. Durability là đã commit thì dù server sập dữ liệu vẫn còn nhờ ghi log trước.',
    wrong: 'Atomicity cho phép lưu một phần nếu lỗi giữa chừng, và dữ liệu đã commit vẫn có thể mất khi server sập.',
  },
  'QC-BE-JUNIOR-03': {
    paraphrase: 'Em chạy EXPLAIN ANALYZE để xem database đang quét cả bảng hay dùng index, và số dòng ước lượng có lệch không. Sau đó em tạo index gồm nhiều cột theo đúng cột lọc và cột sắp xếp, cột lọc chọn lọc hơn để trước. Ngoài ra em sửa cách gọi: bỏ lỗi N+1, chỉ lấy những cột cần, phân trang theo khoá thay cho OFFSET lớn.',
    wrong: 'Không cần EXPLAIN, cứ thêm index cho tất cả các cột là truy vấn nhanh.',
  },
  'QC-BE-JUNIOR-04': {
    paraphrase: 'Khi đăng nhập đúng, server tạo token có thông tin người dùng và ký bằng secret, mỗi request sau đó server kiểm tra chữ ký và thời hạn. Vì token đã phát ra thì khó huỷ, em cho access token sống khoảng mười lăm phút và dùng refresh token đổi mới mỗi lần làm mới. Phần nội dung token chỉ là base64 nên ai cũng đọc được, không bỏ thông tin nhạy cảm vào và luôn chạy qua HTTPS.',
    wrong: 'Payload của JWT đã được mã hoá nên lưu mật khẩu trong đó được, và access token nên sống thật lâu.',
  },
  'QC-BE-JUNIOR-05': {
    paraphrase: 'Em viết một middleware bắt lỗi chung đặt cuối app, các chỗ khác chỉ cần throw lớp lỗi riêng có mã HTTP và mã lỗi. Mọi lỗi trả về cùng một khuôn JSON, lỗi 500 thì chỉ trả câu chung chung, không đưa chi tiết bên trong ra ngoài. Log em ghi dạng JSON bằng pino, kèm request id để lần theo, và không ghi mật khẩu hay thông tin cá nhân.',
    wrong: 'Nên trả nguyên stack trace cho client để dễ debug và ghi cả mật khẩu vào log.',
  },

  // ─────────── BACKEND · SENIOR ───────────
  'QC-BE-SENIOR-01': {
    paraphrase: 'Nếu vừa lưu thanh toán vừa gửi email riêng lẻ thì sập giữa chừng sẽ mất một bên, nên em ghi một dòng sự kiện vào bảng outbox trong cùng transaction với thanh toán. Một worker đọc bảng đó và gửi email, lỗi thì thử lại với thời gian chờ tăng dần, quá số lần thì đưa vào hàng chết để xem. Vì có thể gửi lặp nên bên gửi email phải kiểm tra mã sự kiện để không gửi hai lần.',
    wrong: 'Cứ gửi email ngay trong transaction thanh toán, consumer không cần idempotent vì hàng đợi lo hết.',
  },
  'QC-BE-SENIOR-02': {
    paraphrase: 'Em đọc Redis trước, không có thì lấy từ database rồi lưu lại vào Redis kèm thời gian sống. Khi dữ liệu được sửa thì em xoá key tương ứng để lần đọc sau lấy bản mới. Em còn phải chống trường hợp key hết hạn mà hàng nghìn request cùng đổ vào database, bằng khoá để chỉ một request nạp lại và cho thời hạn lệch ngẫu nhiên.',
    wrong: 'Đặt TTL là đủ, không cần xoá cache khi ghi vì dữ liệu cache luôn mới.',
  },
  'QC-BE-SENIOR-03': {
    paraphrase: 'Em xem p95, p99 độ trễ, tỉ lệ lỗi và tracing để biết request chậm ở đoạn nào. Thường nghẽn ở pool kết nối database bị cạn, truy vấn chậm, hoặc dịch vụ bên ngoài trả lời lâu. Để ổn định em đặt timeout và circuit breaker cho lời gọi ngoài, giới hạn tần suất, tăng số máy, và chuyển việc nặng vào hàng đợi.',
    wrong: 'Chỉ cần tăng timeout lên 60 giây là hết lỗi, nhìn latency trung bình là đủ.',
  },
  'QC-BE-SENIOR-04': {
    paraphrase: 'Chỉ nên tách khi các team cần deploy độc lập hoặc một phần cần scale riêng, và phải chấp nhận thêm độ trễ mạng, khó giữ dữ liệu nhất quán và chi phí vận hành. Em tách dần từng phần theo ranh giới nghiệp vụ, phần mới chạy song song rồi thay dần phần cũ. Mỗi service có database của riêng nó, giao tiếp bằng sự kiện bất đồng bộ, và phải có tracing xuyên service.',
    wrong: 'Microservices luôn tốt hơn monolith, nên viết lại toàn bộ một lần và các service dùng chung một database.',
  },
  'QC-BE-SENIOR-05': {
    paraphrase: 'Đổi kiểu cột thẳng bằng ALTER sẽ ghi lại cả bảng và giữ khoá rất lâu, nên em thêm một cột mới với kiểu mới. Code ghi vào cả hai cột, rồi em chép dữ liệu cũ sang cột mới theo từng nhóm nhỏ để không làm nặng database. Xong thì chuyển phần đọc sang cột mới, bản sau mới xoá cột cũ, bước nào cũng quay lại được.',
    wrong: 'Cứ chạy ALTER TABLE đổi kiểu trực tiếp là nhanh, rồi xoá cột cũ ngay trong cùng lần deploy.',
  },

  // ─────────── QA · FRESHER ───────────
  'QC-QA-FRESHER-01': {
    paraphrase: 'Severity nói lỗi đó gây hại cho hệ thống hay người dùng nặng tới đâu, ví dụ làm sập app hay mất dữ liệu. Priority là phía sản phẩm muốn sửa lỗi đó sớm hay muộn. Ví dụ tên công ty trên trang chủ bị viết sai: không ảnh hưởng chức năng nhưng phải sửa ngay vì xấu hình ảnh.',
    wrong: 'Severity là mức độ khẩn cấp phải sửa, priority là mức ảnh hưởng kỹ thuật, nên severity cao thì priority luôn cao.',
  },
  'QC-QA-FRESHER-02': {
    paraphrase: 'Em test ngay ở hai đầu giới hạn: 7 ký tự phải báo lỗi, 8 ký tự được, 20 ký tự được, 21 ký tự phải báo lỗi. Em chia thành nhóm hợp lệ, nhóm ngắn hơn 8, nhóm dài hơn 20 và để trống, mỗi nhóm lấy một giá trị đại diện. Thêm các trường hợp có dấu cách, ký tự đặc biệt, chữ tiếng Việt, ô mật khẩu có che chữ và câu báo lỗi đúng.',
    wrong: 'Chỉ cần test 8 và 20 ký tự là đủ, còn 21 ký tự vẫn hợp lệ.',
  },
  'QC-QA-FRESHER-03': {
    paraphrase: 'Bug report tốt có tiêu đề nói rõ lỗi, các bước làm theo để ra lỗi, kết quả lẽ ra phải có và kết quả đang thấy. Em ghi thêm trình duyệt, thiết bị, phiên bản app, tài khoản và dữ liệu đã dùng. Cuối cùng em đính kèm ảnh chụp hoặc video, log trong console và đánh giá mức nghiêm trọng.',
    wrong: 'Bug report chỉ cần tiêu đề là đủ, không cần ghi môi trường.',
  },
  'QC-QA-FRESHER-04': {
    paraphrase: 'Smoke test là chạy nhanh vài luồng chính khi có bản build mới để xem có đáng test sâu không. Retest là chạy lại đúng case từng báo lỗi sau khi dev nói đã sửa xong. Regression là kiểm tra những chức năng không ai đụng vào vẫn chạy đúng sau khi có thay đổi, nên đưa vào chạy tự động.',
    wrong: 'Smoke test là test toàn bộ chi tiết mọi chức năng, còn retest và regression là giống nhau.',
  },
  'QC-QA-FRESHER-05': {
    paraphrase: 'Hộp đen là test dựa trên yêu cầu, chỉ đưa dữ liệu vào và xem kết quả ra mà không quan tâm code viết thế nào, ví dụ test form đăng nhập. Hộp trắng thì nhìn vào cấu trúc code để đi qua từng nhánh if else, đo độ phủ câu lệnh. Thường tester làm hộp đen, còn lập trình viên viết unit test là hộp trắng.',
    wrong: 'Kiểm thử hộp đen là đọc code để test từng nhánh, còn hộp trắng thì không xem code.',
  },

  // ─────────── QA · JUNIOR ───────────
  'QC-QA-JUNIOR-01': {
    paraphrase: 'Hay gặp nhất là test chạy nhanh hơn trang tải, em dùng WebDriverWait chờ tới khi phần tử bấm được thay cho chờ cứng số giây. Thứ hai là cách tìm phần tử dễ gãy, em đổi sang id ổn định hoặc data-testid và gom vào Page Object. Thứ ba là các test phụ thuộc nhau hoặc dùng chung dữ liệu, em cho mỗi test tự tạo dữ liệu riêng và dọn sau khi chạy.',
    wrong: 'Cứ thêm Thread.sleep 5 giây trước mỗi bước, và dùng XPath tuyệt đối cho ổn định.',
  },
  'QC-QA-JUNIOR-02': {
    paraphrase: 'Với request đúng em kiểm tra mã trả về, cấu trúc JSON trả về theo schema và các header. Em thử thêm các trường hợp xấu như gửi thiếu trường, token đã hết hạn, hoặc lấy đơn hàng của tài khoản khác. Em lưu đường dẫn và token vào biến môi trường của Postman, nối các request với nhau, rồi chạy cả bộ bằng Newman trong CI.',
    wrong: 'Chỉ cần kiểm tra status code 200 là đủ, chỉ test trường hợp đúng.',
  },
  'QC-QA-JUNIOR-03': {
    paraphrase: 'Mỗi trang em viết một lớp riêng chứa cách tìm các phần tử và các hành động trên trang đó, như nhập email hay bấm đăng nhập. Test khi đó đọc giống các bước người dùng làm và dùng lại được ở nhiều test. Giao diện đổi thì em chỉ sửa trong lớp của trang đó, không phải đi sửa từng test.',
    wrong: 'Page Object Model là mỗi test case viết thành một class, locator để ngay trong từng test.',
  },
  'QC-QA-JUNIOR-04': {
    paraphrase: 'Em dùng cy.intercept trả về dữ liệu giả từ file fixture để test giao diện không phụ thuộc backend chậm. Em đặt tên cho request rồi chờ đúng request đó, dựa vào việc Cypress tự thử lại lệnh thay vì chờ cứng. Dữ liệu cần có thì em tạo qua cy.request gọi API, và vẫn giữ vài test chạy với backend thật.',
    wrong: 'Thêm cy.wait(10000) là ổn, và mock hết, không cần test với backend thật.',
  },
  'QC-QA-JUNIOR-05': {
    paraphrase: 'Em ưu tiên tự động hoá những kiểm tra chạy lặp lại nhiều lần, ít thay đổi và quan trọng như đăng nhập hay thanh toán. Những thứ cần khám phá, chỉ làm một lần hoặc giao diện đang đổi hằng tuần thì em để test tay. Em theo mô hình kim tự tháp, nhiều test ở tầng dưới, và so công viết với công bảo trì về sau.',
    wrong: 'Nên tự động hoá hết mọi test case, kể cả exploratory.',
  },

  // ─────────── QA · SENIOR ───────────
  'QC-QA-SENIOR-01': {
    paraphrase: 'Em tập trung vào chỗ dính tới tiền: hoàn tiền, bị trừ tiền hai lần, đổi loại tiền, cổng thanh toán trả lời chậm. Em test ở nhiều tầng: unit, API, end-to-end, test hợp đồng với môi trường sandbox của cổng thanh toán, thêm bảo mật và hiệu năng. Em đặt tiêu chí bắt đầu và kết thúc, chuẩn bị môi trường staging, dữ liệu test, và theo dõi sau khi phát hành.',
    wrong: 'Chỉ cần test thanh toán thành công bằng thẻ thật trên production, không cần sandbox.',
  },
  'QC-QA-SENIOR-02': {
    paraphrase: 'Em đo xem test nào chậm, test nào chập chờn, cách ly test chập chờn ra và đẩy bớt kiểm tra xuống tầng API hoặc unit. Em chia bộ test chạy song song trên nhiều máy, mỗi pull request chỉ chạy nhóm smoke, cả bộ thì chạy hằng đêm. Phần chuẩn bị em làm nhanh hơn bằng cách tạo dữ liệu qua API và dùng lại phiên đăng nhập.',
    wrong: 'Cứ để test flaky retry đến khi pass, và nên chạy tuần tự hết cho chắc.',
  },
  'QC-QA-SENIOR-03': {
    paraphrase: 'Trước hết em chốt mục tiêu đo được: 1.000 request mỗi giây, p95 dưới 300 ms, tỉ lệ lỗi dưới 1%. Em chạy test tải, test quá tải, test tăng đột ngột và test kéo dài vài giờ trên môi trường giống production với dữ liệu gần thật. Em dùng k6 hoặc JMeter, đồng thời xem CPU, bộ nhớ, database để tìm chỗ nghẽn.',
    wrong: 'Chạy JMeter trên laptop cá nhân, chỉ đo thời gian phản hồi trung bình là đủ.',
  },
  'QC-QA-SENIOR-04': {
    paraphrase: 'Đầu tiên em đánh giá bao nhiêu người dùng bị ảnh hưởng, tái hiện lỗi, rồi cùng team quyết định vá nóng hay quay về bản cũ, đồng thời báo tình hình cho các bên. Sau đó cả nhóm họp tìm nguyên nhân gốc theo kiểu hỏi tại sao nhiều lần, tập trung vào quy trình chứ không trách cá nhân. Cuối cùng em thêm test cho đúng lỗi đó, bổ sung checklist review và cảnh báo trên production.',
    wrong: 'Trước tiên phải tìm ai gây lỗi để kỷ luật, và không thông báo cho khách hàng.',
  },
  'QC-QA-SENIOR-05': {
    paraphrase: 'Em theo dõi số lỗi lọt ra production, tỉ lệ lần deploy gây sự cố và thời gian khôi phục khi có sự cố. Em đưa QA vào sớm: review yêu cầu từ đầu, góp ý để code dễ test, dev tự viết test. Em xem phản hồi người dùng và giám sát production, đặt mục tiêu chất lượng chung cho cả team và xem lại mỗi sprint.',
    wrong: 'Coverage 100% nghĩa là không còn bug, còn tester chỉ nên vào cuối dự án.',
  },
};
