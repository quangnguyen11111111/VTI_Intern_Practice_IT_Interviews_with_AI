// Tác dụng: Luồng "Tài khoản & đăng nhập" trên sơ đồ: đăng nhập email, đăng ký, đăng nhập Google, giữ phiên
//   bằng refresh token, quên / đặt lại / đổi mật khẩu và đăng xuất. Mỗi bước có mô tả làm gì, làm thế nào.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, component, controller, group, middleware, model, page, route, service, util, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'auth',
  title: 'Tài khoản & đăng nhập',
  group: 'USER',
  summary:
    'Cách người dùng vào hệ thống: đăng ký / đăng nhập bằng email hoặc Google, nhận cặp token (access ngắn hạn + refresh dài hạn), giữ phiên khi tải lại trang, quên / đổi mật khẩu và đăng xuất. Mọi API cần đăng nhập đều đi qua middleware `authenticate` ở cuối luồng này.',
  children: [
    group(
      'Đăng nhập bằng email',
      [
        page('Trang đăng nhập', 'pages/LoginPage.tsx', {
          symbols: ['LoginPage'],
          does: 'Màn hình /login: hiện form, gửi email + mật khẩu, đăng nhập xong thì lưu token và chuyển tới trang phù hợp vai trò.',
          how: [
            'Hiển thị `AuthForm` (email, mật khẩu) và nút Google.',
            'Khi API trả về thành công, `handleAuthSuccess` lưu access token, refresh token và thông tin user vào store.',
            'Chuyển về trang người dùng định vào trước đó (nếu bị chặn vì chưa đăng nhập), nếu không thì về trang mặc định theo vai trò (`roleLanding`).',
            'Lỗi từ server (sai mật khẩu, tài khoản khoá…) được hiện ngay trên form.'
          ],
          children: [
            component('Form đăng nhập', 'features/AuthForms/AuthForm.tsx', {
              symbols: ['AuthForm'],
              does: 'Form dùng chung cho đăng nhập và đăng ký: tự vẽ các ô nhập, kiểm tra dữ liệu bằng zod rồi mới gọi hàm gửi.',
              how: [
                'Nhận vào `schema` (luật kiểm tra), danh sách ô nhập và hàm `onSubmit`.',
                'Dùng react-hook-form + `zodResolver`: nhập sai (email sai định dạng, thiếu mật khẩu) thì báo lỗi ngay dưới ô, không gửi request.',
                'Trong lúc gửi thì khoá nút; lỗi theo từng trường do server trả về (`fieldErrors`) được gắn lại vào đúng ô.'
              ],
              children: [
                component('Schema form', 'auth/schemas.ts', {
                  symbols: ['loginSchema'],
                  does: 'Luật kiểm tra form đăng nhập phía trình duyệt: email hợp lệ, mật khẩu không rỗng và không quá 72 byte.',
                  note: 'Giới hạn 72 byte vì bcrypt chỉ dùng 72 byte đầu của mật khẩu; server cũng kiểm tra lại y hệt.'
                })
              ]
            }),
            apiClient('Gọi API đăng nhập', 'auth/apiClient.ts', {
              symbols: ['login', 'request'],
              does: 'Gửi POST /auth/login với email + mật khẩu; hàm `request` chung lo ghép URL, gắn token và đọc lỗi.',
              how: [
                '`login(body)` gọi `request` với method POST và body JSON.',
                '`request` ghép `VITE_API_URL` + `/api/v1/` + đường dẫn, thêm header `Content-Type` và `Authorization: Bearer <access token>` (trừ các API đăng nhập / refresh).',
                'Nếu server trả 401 ở API thường, `request` tự gọi refresh token một lần rồi gửi lại; vẫn lỗi thì ném `ApiError {message, code, fieldErrors}`.',
                'Thành công thì trả về phần `data` trong JSON `{success, message, data}`.'
              ],
              children: [
                route('auth.route.ts', '/auth', 'POST', '/login', {
                  does: 'Cửa vào API đăng nhập. Request đi lần lượt: giới hạn tần suất → kiểm tra body → handler đăng nhập.',
                  note: 'Thứ tự khai báo: `loginRateLimit` → `validate(loginSchema)` → `loginHandler` (bọc `catchAsync` để lỗi được chuyển về middleware xử lý lỗi chung).',
                  children: [
                    middleware('Giới hạn tần suất', 'middlewares/rate-limit.middleware.ts', {
                      symbols: ['RateLimitMiddleware'],
                      does: 'Chặn đoán mật khẩu: mỗi IP chỉ được thử đăng nhập một số lần trong một khoảng thời gian, quá thì trả lỗi 429.',
                      how: [
                        '`RateLimitMiddleware.create({keyPrefix, limit, windowMs})` tạo một middleware; với đăng nhập, `limit` / `windowMs` lấy từ env `RATE_LIMIT_LOGIN_MAX` / `RATE_LIMIT_LOGIN_WINDOW_MS`.',
                        'Mỗi request tính một "khoá" (mặc định theo IP) và tăng bộ đếm của cửa sổ thời gian hiện tại, lưu trong MongoDB (`ApiRateLimitRepository`) để nhiều server dùng chung.',
                        'Vượt `limit` thì dừng luôn, trả 429 kèm thời gian chờ; chưa vượt thì gọi `next()` cho bước tiếp theo.'
                      ]
                    }),
                    validator('Kiểm tra body', 'validators/auth.validator.ts', {
                      symbols: ['loginSchema'],
                      does: 'Kiểm tra body phía server: email đúng định dạng (tự cắt khoảng trắng, chuyển chữ thường), mật khẩu không rỗng và ≤ 72 byte.',
                      how: [
                        'Schema zod mô tả `{ body: { email, password } }`; middleware `validate` chạy schema này trước controller.',
                        'Sai thì trả 400 kèm lỗi theo từng trường, controller không được gọi.',
                        'Đúng thì `req.body` được thay bằng dữ liệu đã chuẩn hoá (email chữ thường, không khoảng trắng thừa).'
                      ]
                    }),
                    controller('Handler đăng nhập', 'controllers/auth.controller.ts', {
                      symbols: ['loginHandler'],
                      does: 'Nhận body đã hợp lệ, gọi service `loginUser`, trả 200 kèm token và thông tin user.',
                      how: [
                        'Gọi `loginUser(req.body)`.',
                        'Đóng gói kết quả thành `{ success: true, message: "Đăng nhập thành công", data }` rồi trả về.',
                        'Không tự bắt lỗi: lỗi `AppError` từ service đi thẳng tới middleware lỗi chung (trả đúng mã 401 / 403).'
                      ],
                      children: [
                        service('Kiểm tra mật khẩu, cấp token', 'services/auth/register-login.ts', {
                          symbols: ['loginUser'],
                          does: 'Tìm tài khoản theo email, so mật khẩu bằng bcrypt, kiểm tra trạng thái, rồi cấp cặp JWT mới và lưu bản băm refresh token.',
                          how: [
                            'Chuẩn hoá email (trim + chữ thường) và tìm user, lấy cả trường `passwordHash` (mặc định bị ẩn).',
                            'Không có user, hoặc tài khoản chỉ đăng nhập bằng Google (không có mật khẩu): vẫn chạy `bcrypt.compare` với một hash giả (`DUMMY_HASH`) rồi báo "Email hoặc mật khẩu không chính xác" (401).',
                            'Sai mật khẩu → 401; tài khoản `LOCKED` → 403 `AUTH_ACCOUNT_LOCKED`; không `ACTIVE` → 401.',
                            'Đúng hết: tạo access token + refresh token (`generateAuthTokens`), lưu bản băm sha256 của refresh token vào bảng `RefreshToken`, trả về `{ user, tokens }`.'
                          ],
                          note: 'Luôn chạy bcrypt kể cả khi email không tồn tại để thời gian phản hồi giống nhau, kẻ xấu không đoán được email nào đã đăng ký.',
                          children: [
                            util('Tạo / băm JWT', 'utils/token.ts', {
                              symbols: ['generateAuthTokens', 'hashToken'],
                              does: 'Tạo cặp JWT ký HS256 (access ngắn hạn, refresh dài hạn) và hàm băm sha256 để lưu refresh token an toàn.',
                              how: [
                                'Access token chứa `sub` (id user), `role`, `credentialVersion`; hết hạn theo env `JWT_ACCESS_EXPIRES_IN`.',
                                'Refresh token có thêm `jti` (mã riêng của token) và `sessionId` (mã phiên đăng nhập, dùng chung cho cả chuỗi token xoay vòng); hết hạn theo `JWT_REFRESH_EXPIRES_IN`.',
                                '`hashToken` băm sha256: database chỉ lưu bản băm nên lộ database cũng không dùng lại được token.'
                              ]
                            }),
                            model('Tài khoản', 'models/user.model.ts', {
                              does: 'Collection `users`: email, mật khẩu đã băm, vai trò, trạng thái ACTIVE / LOCKED, `credentialVersion`, liên kết Google.',
                              note: '`credentialVersion` tăng mỗi khi đổi / đặt lại mật khẩu; token mang số cũ sẽ bị từ chối.'
                            }),
                            model('Refresh token (hash)', 'models/refresh-token.model.ts', {
                              does: 'Collection lưu từng refresh token đã cấp (chỉ bản băm) cùng `jti`, `sessionId`, hạn dùng và cờ đã thu hồi.'
                            })
                          ]
                        })
                      ]
                    })
                  ]
                })
              ]
            }),
            component('Lưu phiên ở client', 'auth/session.ts', {
              symbols: ['setAccessToken', 'setSessionHint', 'hasSessionHint'],
              does: 'Giữ phiên ở trình duyệt: access token chỉ nằm trong bộ nhớ; refresh token nằm trong cookie HttpOnly do server đặt (M7), JavaScript không đọc được.',
              how: [
                '`setAccessToken` gán vào một biến trong module; tắt / tải lại trang là mất, giảm rủi ro bị đánh cắp qua script.',
                '`setSessionHint` chỉ ghi CỜ `ME_ai_session = "1"` vào `sessionStorage` (không phải bí mật) để khi tải lại trang biết có nên gọi refresh; đồng thời xoá khoá refresh token kiểu cũ nếu còn sót.',
                'Nếu trình duyệt chặn `sessionStorage` thì bỏ qua lỗi, phiên chỉ sống trong bộ nhớ.'
              ]
            }),
            component('Store người dùng', 'auth/authStore.ts', {
              symbols: ['useAuthStore'],
              does: 'Kho trạng thái chung (zustand) chứa user đang đăng nhập và tình trạng khôi phục phiên, cho mọi component đọc.',
              how: [
                'Có `user`, `bootstrapStatus` (`idle` / `loading` / `ready`) và các hàm `setUser`, `clearAuth`.',
                'Header, route guard, các trang đều đọc từ đây để biết ai đang đăng nhập và vai trò gì.'
              ]
            })
          ]
        })
      ],
      { does: 'Người dùng nhập email + mật khẩu ở /login; server kiểm tra rồi cấp cặp token để dùng các API khác.' }
    ),
    group(
      'Đăng ký',
      [
        page('Trang đăng ký', 'pages/RegisterPage.tsx', {
          symbols: ['RegisterPage'],
          does: 'Màn hình /register: nhập họ tên, email, mật khẩu; tạo tài khoản xong thì đăng nhập luôn (lưu token) và chuyển trang.',
          how: [
            'Dùng chung `AuthForm` với schema đăng ký.',
            'Thành công: lưu access / refresh token và user vào store giống trang đăng nhập, rồi chuyển tới trang mặc định theo vai trò.'
          ],
          children: [
            apiClient('Gọi API đăng ký', 'auth/apiClient.ts', {
              symbols: ['register'],
              does: 'Gửi POST /auth/register với họ tên, email, mật khẩu.',
              children: [
                route('auth.route.ts', '/auth', 'POST', '/register', {
                  does: 'Cửa vào API đăng ký: giới hạn tần suất đăng ký → kiểm tra body → handler đăng ký.',
                  children: [
                    validator('Kiểm tra body', 'validators/auth.validator.ts', {
                      symbols: ['registerSchema'],
                      does: 'Kiểm tra email hợp lệ, mật khẩu từ 8 ký tự trở lên và ≤ 72 byte, có họ tên.'
                    }),
                    controller('Handler đăng ký', 'controllers/auth.controller.ts', {
                      symbols: ['registerHandler'],
                      does: 'Gọi `registerUser` và trả 201 (đã tạo) kèm token + user.',
                      children: [
                        service('Tạo tài khoản', 'services/auth/register-login.ts', {
                          symbols: ['registerUser'],
                          does: 'Kiểm tra email chưa dùng, băm mật khẩu, tạo user và refresh token trong một transaction, trả về cặp token.',
                          how: [
                            'Email đã tồn tại → 409 `AUTH_EMAIL_ALREADY_EXISTS`.',
                            'Băm mật khẩu bằng bcrypt (số vòng theo env `BCRYPT_SALT_ROUNDS`).',
                            'Mở transaction MongoDB: kiểm tra trùng email lần nữa (phòng hai request đăng ký cùng lúc), tạo user vai trò CANDIDATE, tạo token và lưu bản băm refresh token.',
                            'Trả về `{ user, tokens }` để client đăng nhập luôn.'
                          ]
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      ],
      { does: 'Tạo tài khoản mới bằng email + mật khẩu; tạo xong là đăng nhập luôn.' }
    ),
    group(
      'Đăng nhập bằng Google',
      [
        component('Nút Google', 'features/AuthForms/GoogleSignInButton.tsx', {
          symbols: ['GoogleSignInButton'],
          does: 'Vẽ nút "Đăng nhập bằng Google"; người dùng chọn tài khoản Google thì lấy được credential (ID token) gửi lên server.',
          how: [
            'Nạp thư viện Google Identity Services, vẽ nút chính thức của Google vào ô chứa.',
            'Google gọi lại với `credential` (một JWT do Google ký) → gửi lên server qua `googleLogin`.',
            'Thành công thì gọi `onSuccess` (trang đăng nhập lưu token như bình thường); lỗi thì hiện thông báo dưới nút.'
          ],
          children: [
            component('Nạp Google Identity Services', 'auth/googleIdentity.ts', {
              symbols: ['loadGoogleIdentityScript', 'initializeGoogleIdentity'],
              does: 'Chèn script của Google vào trang một lần duy nhất và khởi tạo với Client ID của dự án.',
              how: [
                'Nếu script đã có (`window.google.accounts.id`) thì dùng luôn; đang tải dở thì dùng chung Promise đang chờ.',
                '`initializeGoogleIdentity` gọi `google.accounts.id.initialize` với Client ID và hàm nhận credential.'
              ]
            }),
            apiClient('Gửi credential lên server', 'auth/apiClient.ts', {
              symbols: ['googleLogin'],
              does: 'Gửi POST /auth/google với `{ credential }` nhận từ Google.',
              children: [
                route('auth.route.ts', '/auth', 'POST', '/google', {
                  does: 'Cửa vào đăng nhập Google; dùng chung giới hạn tần suất với đăng nhập email.',
                  children: [
                    controller('Handler Google', 'controllers/auth.controller.ts', {
                      symbols: ['googleAuthHandler'],
                      does: 'Gọi `loginWithGoogle(credential)` và trả về token + user.',
                      children: [
                        service('Tạo / liên kết tài khoản', 'services/auth/google-login.ts', {
                          symbols: ['loginWithGoogle'],
                          does: 'Từ thông tin Google đã xác minh: tìm tài khoản đã liên kết, hoặc liên kết với tài khoản cùng email, hoặc tạo tài khoản mới.',
                          how: [
                            'Xác minh credential bằng `verifyGoogleIdToken` → lấy `sub` (mã người dùng Google), email, tên, ảnh.',
                            'Tìm user có `googleSubject = sub`: có thì kiểm tra trạng thái rồi đăng nhập.',
                            'Chưa có: tìm theo email. Chỉ tự liên kết nếu là Gmail hoặc email công ty được Google xác nhận (`hd` khớp tên miền); còn lại báo 409 `AUTH_GOOGLE_ACCOUNT_LINK_REQUIRED`.',
                            'Không có tài khoản nào: tạo user mới (không có mật khẩu) với tên lấy từ Google.',
                            'Mọi thao tác chạy trong transaction, thử lại tối đa 3 lần nếu đụng độ; cuối cùng cấp cặp token như đăng nhập thường.'
                          ],
                          note: 'Email đã liên kết với một tài khoản Google khác → 409 `AUTH_GOOGLE_SUBJECT_CONFLICT`.',
                          children: [
                            service('Xác minh ID token', 'services/auth/GoogleIdentityService.ts', {
                              symbols: ['verifyGoogleIdToken'],
                              does: 'Kiểm tra credential đúng là do Google ký, đúng Client ID của dự án, còn hạn; trả về thông tin người dùng Google.',
                              how: [
                                'Chưa cấu hình `GOOGLE_CLIENT_ID` → 503 `AUTH_GOOGLE_NOT_CONFIGURED`.',
                                'Token rỗng / quá dài / không giải mã được → 401 `AUTH_INVALID_GOOGLE_CREDENTIAL`.',
                                'Chỉ nhận thuật toán RS256; lấy khoá công khai của Google (googleapis.com/oauth2/v3/certs) theo `kid` trong header, xác minh chữ ký, `aud` (Client ID), `iss` (Google) và hạn dùng.'
                              ]
                            })
                          ]
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      ],
      { does: 'Đăng nhập bằng tài khoản Google: Google xác nhận danh tính, server tạo hoặc liên kết tài khoản rồi cấp token.' }
    ),
    group(
      'Giữ phiên & làm mới token',
      [
        component('Khôi phục phiên khi tải trang', 'auth/AuthBootstrap.tsx', {
          symbols: ['AuthBootstrap'],
          does: 'Khi mở / tải lại trang: nếu còn refresh token thì xin cặp token mới để người dùng không phải đăng nhập lại.',
          how: [
            'Bọc toàn bộ ứng dụng; chạy đúng một lần khi khởi động.',
            'Đặt trạng thái `loading` → tab có cờ phiên (`hasSessionHint`) thì gọi `refreshSession()` (cookie tự gửi kèm); lỗi thì coi như chưa đăng nhập.',
            'Xong thì đặt `ready`; các route guard chờ trạng thái này rồi mới quyết định cho vào hay chuyển về /login.'
          ]
        }),
        apiClient('Tự refresh khi gặp 401', 'auth/apiClient.ts', {
          symbols: ['authenticatedFetch', 'refreshSession'],
          does: 'Khi access token hết hạn (API trả 401), tự xin token mới bằng refresh token rồi gửi lại request, người dùng không thấy gì.',
          how: [
            '`refreshSession` gọi POST /auth/refresh với header `X-Refresh-Transport: cookie` và `credentials: "include"` (body rỗng, token đi bằng cookie); nếu nhiều request cùng hết hạn một lúc thì dùng chung một lần refresh (biến `refreshPromise`).',
            'Có token mới thì lưu lại và gửi lại request ban đầu đúng một lần.',
            'Refresh thất bại: xoá token, xoá user khỏi store → người dùng bị đưa về trang đăng nhập.'
          ],
          note: 'Gộp các request refresh đồng thời là bắt buộc: refresh token chỉ dùng được một lần, gửi hai lần sẽ bị coi là token bị đánh cắp.',
          children: [
            route('auth.route.ts', '/auth', 'POST', '/refresh', {
              does: 'Cửa vào làm mới token: nhận refresh token cũ (body, hoặc cookie HttpOnly khi có header `X-Refresh-Transport: cookie`), trả cặp token mới.',
              children: [
                service('Refresh token qua cookie HttpOnly (M7)', 'utils/refresh-cookie.ts', {
                  symbols: ['useRefreshCookie', 'deliverAuthResult', 'setRefreshCookie', 'clearRefreshCookie'],
                  does: 'Trình duyệt gửi header `X-Refresh-Transport: cookie` thì token nằm trong cookie HttpOnly (không có trong body); không có header thì dùng body như cũ.',
                  how: [
                    '`useRefreshCookie` (trước validate ở /refresh, /logout): có header và body thiếu token → lấy token từ cookie. Không có header thì cookie bị bỏ qua (chống CSRF: header tuỳ chỉnh bắt buộc preflight CORS).',
                    '`deliverAuthResult` (sau đăng ký / đăng nhập / Google / refresh): đặt cookie `HttpOnly; SameSite=Strict; Path=/api/v1/auth` (+ `Secure` ở production), hết hạn theo `exp` của token, và bỏ `refreshToken` khỏi body.',
                    'Đăng xuất ở chế độ cookie luôn xoá cookie, kể cả khi token không hợp lệ.'
                  ],
                  note: 'CORS bật `credentials: true` cho các origin trong `CORS_ALLOWED_ORIGINS`.'
                }),
                controller('Handler refresh', 'controllers/auth.controller.ts', {
                  symbols: ['refreshTokenHandler'],
                  does: 'Gọi `refreshAuthTokens(refreshToken)` và trả cặp token mới.',
                  children: [
                    service('Xoay vòng refresh token', 'services/auth/refresh-logout.ts', {
                      symbols: ['refreshAuthTokens', 'findGraceSuccessor', 'REFRESH_REUSE_GRACE_MS'],
                      does: 'Đổi refresh token cũ lấy cặp token mới; token cũ bị thu hồi ngay, nên mỗi refresh token chỉ dùng được một lần.',
                      how: [
                        'Xác minh chữ ký và hạn của refresh token; sai → 401 `AUTH_INVALID_REFRESH_TOKEN`.',
                        'Trong transaction: kiểm tra user còn `ACTIVE` (bị khoá thì thu hồi mọi token, trả 403) và `credentialVersion` khớp (đã đổi mật khẩu thì token cũ vô hiệu).',
                        'Tìm bản ghi token theo đủ `jti` + bản băm + user + `sessionId`. Nếu token này ĐÃ bị thu hồi trước đó → có người dùng lại token cũ → thu hồi cả chuỗi token cùng `sessionId` (401 `AUTH_TOKEN_REVOKED`).',
                        'Ngoại lệ ân hạn (`findGraceSuccessor`, F-20.1): token cũ bị XOAY VÒNG chưa quá `REFRESH_REUSE_GRACE_MS` (10 giây) và token kế tiếp (`replacedByJti`) chưa ai dùng → coi là trình duyệt chưa nhận được token mới (F5 giữa lúc refresh): thu hồi token kế tiếp thay cho token cũ rồi cấp token mới như bình thường.',
                        'Hợp lệ: đánh dấu token cũ đã thu hồi, cấp cặp token mới cùng `sessionId`, lưu bản băm token mới và ghi `replacedByJti` vào token vừa thu hồi.'
                      ],
                      note: '"Token family" = mọi refresh token sinh ra từ cùng một lần đăng nhập (cùng `sessionId`). Phát hiện dùng lại token cũ là đăng xuất cả chuỗi để kẻ trộm token không dùng tiếp được. Ân hạn không làm mất phát hiện: mỗi phiên vẫn chỉ có 1 token hiệu lực, bên giữ token bị thay dùng lại sau 10 giây vẫn kích hoạt thu hồi cả chuỗi.'
                    })
                  ]
                })
              ]
            })
          ]
        }),
        component('Chặn route theo vai trò (client)', 'auth/ProtectedRoute.tsx', {
          symbols: ['ProtectedRoute', 'GuestRoute'],
          does: 'Bảo vệ trang ở trình duyệt: chưa đăng nhập thì về /login, sai vai trò thì về trang của vai trò đó; đã đăng nhập thì không vào lại /login.',
          how: [
            'Chờ `bootstrapStatus = ready` (đang khôi phục phiên thì hiện màn chờ).',
            '`ProtectedRoute allowedRoles=[...]`: không có user → chuyển /login (nhớ trang định vào); vai trò không nằm trong danh sách → chuyển về `roleLanding`.',
            '`GuestRoute` (bọc login / register / quên mật khẩu): đã đăng nhập thì chuyển đi.'
          ],
          note: 'Đây chỉ là chặn giao diện cho tiện; bảo vệ thật nằm ở middleware `authenticate` / `authorize` phía server.'
        }),
        middleware('Xác thực & phân quyền (server)', 'middlewares/auth.middleware.ts', {
          symbols: ['authenticate', 'authorize', 'requireAdmin'],
          does: 'Cổng bảo vệ của mọi API cần đăng nhập: đọc access token, xác định người gọi là ai, có quyền gì; sai thì chặn trước controller.',
          how: [
            '`authenticate`: lấy header `Authorization: Bearer <token>`, xác minh JWT, tải user từ DB.',
            'Chặn nếu user không tồn tại, bị khoá (403 `AUTH_ACCOUNT_LOCKED`), không hoạt động, hoặc `credentialVersion` trong token khác DB (đã đổi mật khẩu).',
            'Hợp lệ thì gắn `req.user` cho các bước sau dùng.',
            '`authorize(...roles)` kiểm tra vai trò; `requireAdmin` = `authorize("ADMIN")`.'
          ]
        })
      ],
      { does: 'Cách hệ thống giữ người dùng đăng nhập: khôi phục phiên khi tải trang, tự làm mới token, chặn trang / API theo vai trò.' }
    ),
    group(
      'Quên / đặt lại mật khẩu',
      [
        page('Trang quên mật khẩu', 'pages/ForgotPasswordPage.tsx', {
          symbols: ['ForgotPasswordPage'],
          does: 'Màn hình nhập email để nhận mã OTP đặt lại mật khẩu; gửi xong chuyển sang trang nhập mã.',
          how: [
            'Form một ô email, kiểm tra bằng `forgotPasswordSchema`.',
            'Luôn báo "nếu email tồn tại bạn sẽ nhận được mã" dù email có hay không, để không lộ email nào đã đăng ký.'
          ],
          children: [
            apiClient('Yêu cầu OTP', 'auth/apiClient.ts', {
              symbols: ['forgotPassword'],
              does: 'Gửi POST /auth/password/forgot với email.',
              children: [
                route('auth.route.ts', '/auth', 'POST', '/password/forgot', {
                  does: 'Cửa vào yêu cầu mã OTP: kiểm tra body rồi gọi handler.',
                  children: [
                    controller('Handler quên mật khẩu', 'controllers/auth.controller.ts', {
                      symbols: ['forgotPasswordHandler'],
                      does: 'Gọi `requestPasswordReset(email)` rồi luôn trả 202 với cùng một câu thông báo.',
                      children: [
                        service('Sinh OTP, giữ chỗ chống spam', 'services/auth/password-reset.ts', {
                          symbols: ['requestPasswordReset', 'acquirePasswordResetReservation'],
                          does: 'Chống gửi dồn dập theo email, sinh mã OTP 10 phút, lưu bản băm và gửi email chứa mã.',
                          how: [
                            'Băm email bằng HMAC (DB không lưu email thô ở bảng này).',
                            '`acquirePasswordResetReservation` giữ chỗ: mỗi email phải cách lần trước ít nhất 60 giây và tối đa 5 lần trong 1 giờ; không giữ được chỗ thì dừng im lặng.',
                            'Email không tồn tại / bị khoá: vẫn tạo bản ghi "giả" (`isSynthetic`) để thời gian xử lý giống nhau, nhưng không gửi được đổi mật khẩu.',
                            'Sinh OTP ngẫu nhiên an toàn, lưu bản băm HMAC với hạn 10 phút, gửi email qua `EmailService`.'
                          ],
                          children: [
                            service('Gửi email OTP', 'services/email/EmailService.ts', {
                              symbols: ['EmailService'],
                              does: 'Gửi email "Mã xác thực đặt lại mật khẩu" (hiệu lực 10 phút) qua SMTP bằng nodemailer.',
                              how: [
                                'Mặc định dùng `NodemailerEmailProvider` cấu hình từ env SMTP; test có thể thay provider giả bằng `setProvider`.',
                                '`sendPasswordResetOtp(to, otp)` tạo nội dung text + HTML rồi gửi.'
                              ]
                            }),
                            model('Mã OTP (băm)', 'models/password-reset-otp.model.ts', {
                              does: 'Collection lưu mã OTP (chỉ bản băm): email băm, hạn dùng, số lần nhập sai, đã dùng chưa, đã gửi được chưa.'
                            })
                          ]
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        }),
        page('Trang đặt lại mật khẩu', 'pages/ResetPasswordPage.tsx', {
          symbols: ['ResetPasswordPage'],
          does: 'Màn hình nhập email, mã OTP nhận qua mail và mật khẩu mới; thành công thì quay về đăng nhập.',
          children: [
            route('auth.route.ts', '/auth', 'POST', '/password/reset', {
              does: 'Cửa vào đặt lại mật khẩu bằng OTP: kiểm tra body rồi gọi handler.',
              children: [
                controller('Handler đặt lại', 'controllers/auth.controller.ts', {
                  symbols: ['resetPasswordHandler'],
                  does: 'Gọi `resetPassword(email, otp, newPassword)` và trả 200.',
                  children: [
                    service('Kiểm OTP, đổi mật khẩu', 'services/auth/password-reset.ts', {
                      symbols: ['resetPassword'],
                      does: 'Kiểm tra mã OTP mới nhất của email (còn hạn, chưa dùng, sai chưa quá 5 lần), rồi đặt mật khẩu mới và đăng xuất mọi nơi.',
                      how: [
                        'Tìm OTP chưa dùng mới nhất theo email băm; hết hạn / sai ≥ 5 lần / chưa gửi được → 400 `AUTH_INVALID_OR_EXPIRED_OTP`.',
                        'So mã bằng `timingSafeEqual` (thời gian so sánh không phụ thuộc mã đúng bao nhiêu ký tự); sai thì tăng số lần sai.',
                        'Đúng: trong transaction đánh dấu OTP đã dùng, băm mật khẩu mới, tăng `credentialVersion` và thu hồi mọi refresh token của user.'
                      ],
                      note: 'Mọi lỗi đều trả cùng một câu "Mã xác thực không hợp lệ hoặc đã hết hạn" để không lộ lý do cụ thể.'
                    })
                  ]
                })
              ]
            })
          ]
        })
      ],
      { does: 'Người dùng quên mật khẩu nhận mã OTP qua email, rồi dùng mã đó để đặt mật khẩu mới.' }
    ),
    group(
      'Đổi mật khẩu & đăng xuất',
      [
        page('Trang đổi mật khẩu', 'pages/ChangePasswordPage.tsx', {
          symbols: ['ChangePasswordPage'],
          does: 'Màn hình cho người đang đăng nhập đổi mật khẩu: nhập mật khẩu hiện tại, mật khẩu mới và xác nhận.',
          children: [
            route('auth.route.ts', '/auth', 'PATCH', '/password', {
              does: 'Cửa vào đổi mật khẩu: bắt buộc đã đăng nhập (`authenticate`), kiểm tra body rồi gọi handler.',
              children: [
                controller('Handler đổi mật khẩu', 'controllers/auth.controller.ts', {
                  symbols: ['changePasswordHandler'],
                  does: 'Lấy id người dùng từ `req.user`, gọi `changePassword` và trả 200.',
                  children: [
                    service('Đổi mật khẩu', 'services/auth/account-security.ts', {
                      symbols: ['changePassword'],
                      does: 'Kiểm tra mật khẩu hiện tại, cấm dùng lại mật khẩu cũ, lưu mật khẩu mới và vô hiệu mọi token đang dùng.',
                      how: [
                        'Tải user; bị khoá → 403, không hoạt động → 401.',
                        'Sai mật khẩu hiện tại → 400 `AUTH_INVALID_CURRENT_PASSWORD`; mật khẩu mới trùng mật khẩu cũ → 400 `AUTH_PASSWORD_REUSED`.',
                        'Trong transaction: cập nhật hash mới (chỉ khi hash cũ chưa bị ai đổi trước, nếu đã đổi → 409), tăng `credentialVersion`, thu hồi mọi refresh token.'
                      ],
                      note: 'Tăng `credentialVersion` khiến mọi access token cũ bị `authenticate` từ chối, kể cả trên thiết bị khác: người dùng phải đăng nhập lại.'
                    })
                  ]
                })
              ]
            })
          ]
        }),
        component('Nút đăng xuất ở Header', 'components/layout/Header.tsx', {
          symbols: ['Header'],
          does: 'Thanh điều hướng trên cùng; menu tài khoản có nút "Đăng xuất" gọi API đăng xuất rồi chuyển về /login.',
          children: [
            apiClient('Gọi API đăng xuất', 'auth/apiClient.ts', {
              symbols: ['logout'],
              does: 'Gọi POST /auth/logout (refresh token đi bằng cookie HttpOnly), rồi xoá phiên và user ở trình duyệt dù server trả lỗi.',
              children: [
                route('auth.route.ts', '/auth', 'POST', '/logout', {
                  does: 'Cửa vào đăng xuất: nhận refresh token cần thu hồi (body hoặc cookie); chế độ cookie thì xoá cookie.',
                  children: [
                    controller('Handler đăng xuất', 'controllers/auth.controller.ts', {
                      symbols: ['logoutHandler'],
                      does: 'Gọi `logoutUser(refreshToken)` và trả 200.',
                      children: [
                        service('Thu hồi refresh token', 'services/auth/refresh-logout.ts', {
                          symbols: ['logoutUser'],
                          does: 'Xác minh refresh token rồi đánh dấu đã thu hồi, nên token đó không làm mới được nữa.',
                          how: [
                            'Xác minh chữ ký; sai → 401.',
                            'Trong transaction: tìm user và bản ghi token, đặt `isRevoked = true`.',
                            'Gọi đăng xuất nhiều lần với cùng token vẫn an toàn (lần sau không đổi gì).'
                          ]
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      ],
      { does: 'Người đang đăng nhập đổi mật khẩu (mọi phiên cũ bị đăng xuất) hoặc tự đăng xuất.' }
    )
  ]
};
