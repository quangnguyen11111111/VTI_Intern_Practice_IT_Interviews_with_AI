// Tác dụng: Đọc và validate toàn bộ biến môi trường bằng zod (`getEnv()`, kiểu `AppEnv`,
//   `isPlaceholder`). Là nơi duy nhất được đọc `process.env` (có test runtime-env-boundary kiểm tra).
import { z } from "zod";
import dotenv from "dotenv";

export const isPlaceholder = (value: string): boolean =>
  /replace[-_ ]?with|change[-_ ]?me|placeholder|default[_-]|your[-_ ]|example|dummy|^test(?:[-_ ]|$)/i.test(
    value,
  ) || /^(.)\1+$/.test(value);

const placeholderSecrets = new Set([
  "replace-with-at-least-32-random-characters",
  "replace-with-another-at-least-32-random-characters",
  "replace-with-password-reset-secret-at-least-32-chars",
]);

const placeholderSmtpValues = new Set([
  "smtp.example.com",
  "replace-with-smtp-user",
  "replace-with-smtp-password",
  "no-reply@example.com",
]);

const expiresInRegex = /^(\d+)(ms|s|m|h|d|w|y)?$/i;
const byteSizeRegex = /^(\d+)(b|kb|mb)$/i;

const byteSizeSchema = (name: string, defaultValue: string, maxBytes: number) =>
  z
    .string()
    .trim()
    .regex(byteSizeRegex, `${name} must use a size such as 256kb or 1mb`)
    .optional()
    .default(defaultValue)
    .transform((value) => {
      const match = byteSizeRegex.exec(value);
      if (!match) {
        return 0;
      }

      const amount = Number(match[1]);
      const unit = match[2].toLowerCase();
      const multiplier = unit === "mb" ? 1024 * 1024 : unit === "kb" ? 1024 : 1;
      return amount * multiplier;
    })
    .refine((value) => value >= 1024 && value <= maxBytes, {
      message: `${name} must be between 1kb and ${
        maxBytes >= 1024 * 1024
          ? `${maxBytes / (1024 * 1024)}mb`
          : `${maxBytes / 1024}kb`
      }`,
    });

const corsAllowedOriginsSchema = z
  .string()
  .optional()
  .default("")
  .transform((rawValue, ctx) => {
    const origins = rawValue
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean);
    const normalizedOrigins: string[] = [];

    for (const origin of origins) {
      if (origin.includes("*")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "CORS_ALLOWED_ORIGINS does not support wildcard origins",
        });
        continue;
      }

      try {
        const parsed = new URL(origin);
        const hasUnexpectedParts =
          !["http:", "https:"].includes(parsed.protocol) ||
          parsed.username !== "" ||
          parsed.password !== "" ||
          parsed.pathname !== "/" ||
          parsed.search !== "" ||
          parsed.hash !== "";

        if (hasUnexpectedParts) {
          throw new Error("invalid origin");
        }

        normalizedOrigins.push(parsed.origin);
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `CORS_ALLOWED_ORIGINS contains an invalid origin: ${origin}`,
        });
      }
    }

    return [...new Set(normalizedOrigins)];
  });

// P4-21: so nguyen duong doc tu env (dung cho nhom bien giong noi).
const intEnvSchema = (name: string, defaultValue: string, min: number) =>
  z
    .string()
    .optional()
    .default(defaultValue)
    .transform((val) => {
      const value = parseInt(val, 10);
      if (isNaN(value) || value < min) {
        throw new Error(`${name} must be an integer >= ${min}`);
      }
      return value;
    });

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
    CORS_ALLOWED_ORIGINS: corsAllowedOriginsSchema,
    JSON_BODY_LIMIT: byteSizeSchema(
      "JSON_BODY_LIMIT",
      "256kb",
      2 * 1024 * 1024,
    ),
    FORM_BODY_LIMIT: byteSizeSchema("FORM_BODY_LIMIT", "64kb", 512 * 1024),
    TRUST_PROXY_HOPS: z
      .string()
      .optional()
      .default("0")
      .transform((value) => Number(value))
      .refine((value) => Number.isInteger(value) && value >= 0 && value <= 5, {
        message: "TRUST_PROXY_HOPS must be an integer between 0 and 5",
      }),
    PORT: z
      .string()
      .optional()
      .default("3000")
      .transform((val) => {
        const port = parseInt(val, 10);
        if (isNaN(port) || port < 1 || port > 65535) {
          throw new Error(
            "PORT must be a valid port number between 1 and 65535",
          );
        }
        return port;
      }),
    MONGODB_URI: z
      .string()
      .min(1, "MONGODB_URI is required")
      .default("mongodb://127.0.0.1:27017/ai_interview_practice"),
    GEMINI_API_KEY: z.string().optional().default(""),
    // VERTEX-1 (03/12/2026): goi Gemini qua dau nao. aistudio = API key AI Studio (GEMINI_API_KEY, tra truoc
    // trong AI Studio); vertex = Vertex AI cua Google Cloud (service account, tinh vao Cloud Billing nen dung
    // duoc credit GCP). Cung model, cung prompt; chi doi cach xac thuc va noi tinh tien.
    GEMINI_BACKEND: z.enum(["aistudio", "vertex"]).default("aistudio"),
    VERTEX_PROJECT_ID: z.string().trim().optional().default(""),
    // Model Gemini 3.x tren Vertex chu yeu phuc vu o endpoint "global".
    VERTEX_LOCATION: z.string().trim().min(1).default("global"),
    // Duong dan file JSON khoa service account. De trong = Application Default Credentials (gcloud auth
    // application-default login, hoac bien GOOGLE_APPLICATION_CREDENTIALS).
    VERTEX_KEY_FILE: z.string().trim().optional().default(""),
    // Model dung khi GEMINI_BACKEND=vertex (thay cho GEMINI_MODEL). 03/12/2026: project moi tren Vertex khong goi
    // duoc gemini-3.6-flash (404 "does not have access"), 3.8-flash goi duoc va cung gia theo trang gia Google.
    VERTEX_GEMINI_MODEL: z.string().trim().min(1).default("gemini-3.8-flash"),
    GEMINI_MODEL: z.string().trim().min(1).default("gemini-3.6-flash"),
    GEMINI_TEMPERATURE: z
      .string()
      .optional()
      .default("0.5")
      .transform((val) => {
        const temperature = Number(val);
        if (Number.isNaN(temperature) || temperature < 0 || temperature > 2) {
          throw new Error(
            "GEMINI_TEMPERATURE must be a number between 0 and 2",
          );
        }
        return temperature;
      }),
    // FITJ-1 (23/12/2026): model + nhiet do RIENG cho boc tach CV/JD (diem Fit phu thuoc truoc het vao buoc nay).
    // De trong = dung GEMINI_MODEL / GEMINI_TEMPERATURE nhu cac loai goi khac. Ten model phai goi duoc tren
    // GEMINI_BACKEND dang dung (khong co ban rieng cho vertex nhu VERTEX_GEMINI_MODEL).
    GEMINI_EXTRACTION_MODEL: z.string().trim().optional().default(""),
    GEMINI_EXTRACTION_TEMPERATURE: z
      .string()
      .trim()
      .optional()
      .default("")
      .transform((val) => {
        if (val === "") return null;
        const temperature = Number(val);
        if (Number.isNaN(temperature) || temperature < 0 || temperature > 2) {
          throw new Error(
            "GEMINI_EXTRACTION_TEMPERATURE must be empty or a number between 0 and 2",
          );
        }
        return temperature;
      }),
    // FITJ-3 (23/12/2026): nguoi phan tung yeu cau JD (FitRequirementJudge) khi tao bao cao Fit. false = chi dung cong
    // thuc nhu FIT-v2.8 (0 token). Model / nhiet do rieng cung kieu FITJ-1; de trong = dung GEMINI_MODEL / GEMINI_TEMPERATURE.
    // Mac dinh TAT: do tren bo hieu chuan, bat nguoi phan voi trong so FitPolicy hien tai lam diem lech nguoi cham nhieu
    // hon (docs/metrics/fit-calibration.md, "So sanh cach cham tren ban dong bang"); chi bat sau FITJ-5 (hoc trong so).
    FIT_JUDGE_ENABLED: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
    GEMINI_FIT_JUDGE_MODEL: z.string().trim().optional().default(""),
    GEMINI_FIT_JUDGE_TEMPERATURE: z
      .string()
      .trim()
      .optional()
      .default("")
      .transform((val) => {
        if (val === "") return null;
        const temperature = Number(val);
        if (Number.isNaN(temperature) || temperature < 0 || temperature > 2) {
          throw new Error(
            "GEMINI_FIT_JUDGE_TEMPERATURE must be empty or a number between 0 and 2",
          );
        }
        return temperature;
      }),
    GEMINI_MAX_OUTPUT_TOKENS_GENERATION: z
      .string()
      .optional()
      .default("4096")
      .transform((val) => {
        const tokens = parseInt(val, 10);
        if (isNaN(tokens) || tokens < 1) {
          throw new Error(
            "GEMINI_MAX_OUTPUT_TOKENS_GENERATION must be a positive integer",
          );
        }
        return tokens;
      }),
    GEMINI_MAX_OUTPUT_TOKENS_EVALUATION: z
      .string()
      .optional()
      .default("3072")
      .transform((val) => {
        const tokens = parseInt(val, 10);
        if (isNaN(tokens) || tokens < 1) {
          throw new Error(
            "GEMINI_MAX_OUTPUT_TOKENS_EVALUATION must be a positive integer",
          );
        }
        return tokens;
      }),
    GEMINI_MAX_OUTPUT_TOKENS_EXTRACTION: z
      .string()
      .optional()
      .default("8192")
      .transform((val) => {
        const tokens = parseInt(val, 10);
        if (isNaN(tokens) || tokens < 1) {
          throw new Error(
            "GEMINI_MAX_OUTPUT_TOKENS_EXTRACTION must be a positive integer",
          );
        }
        return tokens;
      }),
    // C3 (25/11/2026): model co "suy nghi" tinh token suy nghi vao maxOutputTokens -> JSON bi cat (MAX_TOKENS).
    // Ngan sach suy nghi duoc gui kem va CONG THEM vao maxOutputTokens de phan JSON giu du ngan sach o tren. 0 = tat.
    GEMINI_THINKING_BUDGET: z
      .string()
      .optional()
      .default("1024")
      .transform((val) => {
        const tokens = parseInt(val, 10);
        if (isNaN(tokens) || tokens < 0) {
          throw new Error("GEMINI_THINKING_BUDGET must be a non-negative integer");
        }
        return tokens;
      }),
    RETENTION_MUTATION_ENABLED: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
    RETENTION_APPROVAL_ID: z
      .string()
      .regex(/^(?:|POLICY-[A-Z0-9-]{3,60})$/)
      .default(""),
    JWT_ACCESS_SECRET: z
      .string()
      .min(32, "JWT_ACCESS_SECRET must be at least 32 characters long"),
    JWT_REFRESH_SECRET: z
      .string()
      .min(32, "JWT_REFRESH_SECRET must be at least 32 characters long"),
    JWT_ACCESS_EXPIRES_IN: z
      .string()
      .regex(
        expiresInRegex,
        "JWT_ACCESS_EXPIRES_IN must be a valid duration (e.g. 15m, 1h, 7d)",
      )
      .default("1d"),
    JWT_REFRESH_EXPIRES_IN: z
      .string()
      .regex(
        expiresInRegex,
        "JWT_REFRESH_EXPIRES_IN must be a valid duration (e.g. 7d, 30d, 1y)",
      )
      .default("7d"),
    BCRYPT_SALT_ROUNDS: z
      .string()
      .optional()
      .default("12")
      .transform((val) => {
        const rounds = parseInt(val, 10);
        if (isNaN(rounds) || rounds < 10 || rounds > 14) {
          throw new Error(
            "BCRYPT_SALT_ROUNDS must be an integer between 10 and 14",
          );
        }
        return rounds;
      }),
    PASSWORD_RESET_SECRET: z
      .string()
      .min(32, "PASSWORD_RESET_SECRET must be at least 32 characters long")
      .default(
        "default_password_reset_secret_key_at_least_32_characters_long_12345",
      ),
    GOOGLE_CLIENT_ID: z.string().trim().optional().default(""),
    SMTP_HOST: z
      .string()
      .trim()
      .min(1, "SMTP_HOST cannot be empty")
      .optional()
      .default("localhost"),
    SMTP_PORT: z
      .string()
      .optional()
      .default("587")
      .transform((val) => {
        const port = parseInt(val, 10);
        if (isNaN(port) || port < 1 || port > 65535) {
          throw new Error(
            "SMTP_PORT must be a valid port number between 1 and 65535",
          );
        }
        return port;
      }),
    SMTP_SECURE: z
      .enum(["true", "false", "1", "0"])
      .optional()
      .default("false")
      .transform((val) => val === "true" || val === "1"),
    SMTP_USER: z.string().optional().default(""),
    SMTP_PASS: z.string().optional().default(""),
    SMTP_FROM: z
      .string()
      .trim()
      .min(1, "SMTP_FROM cannot be empty")
      .optional()
      .default("no-reply@ME.com.vn"),

    // QUO-01: Daily interview quota
    DAILY_INTERVIEW_QUOTA: z
      .string()
      .optional()
      .default("5")
      .transform((val) => {
        const limit = parseInt(val, 10);
        if (isNaN(limit) || limit < 1) {
          throw new Error("DAILY_INTERVIEW_QUOTA must be a positive integer");
        }
        return limit;
      }),
    // M2: phien PENDING / IN_PROGRESS khong hoat dong qua so gio nay -> job tu chuyen ABANDONED.
    INTERVIEW_INACTIVITY_HOURS: z
      .string()
      .optional()
      .default("24")
      .transform((val) => {
        const hours = parseInt(val, 10);
        if (isNaN(hours) || hours < 1) {
          throw new Error("INTERVIEW_INACTIVITY_HOURS must be a positive integer");
        }
        return hours;
      }),
    QUOTA_TIMEZONE: z
      .string()
      .trim()
      .min(1, "QUOTA_TIMEZONE cannot be empty")
      .default("Asia/Ho_Chi_Minh"),

    // P1-26: Separate daily AI quota for document intake (JD/CV extraction)
    DAILY_INTAKE_QUOTA: z
      .string()
      .optional()
      .default("10")
      .transform((val) => {
        const limit = parseInt(val, 10);
        if (isNaN(limit) || limit < 1) {
          throw new Error("DAILY_INTAKE_QUOTA must be a positive integer");
        }
        return limit;
      }),

    // QUO-01: Technical rate limiting
    RATE_LIMIT_LOGIN_MAX: z
      .string()
      .optional()
      .default("10")
      .transform((val) => {
        const limit = parseInt(val, 10);
        if (isNaN(limit) || limit < 1) {
          throw new Error("RATE_LIMIT_LOGIN_MAX must be a positive integer");
        }
        return limit;
      }),
    RATE_LIMIT_LOGIN_WINDOW_MS: z
      .string()
      .optional()
      .default("60000")
      .transform((val) => {
        const window = parseInt(val, 10);
        if (isNaN(window) || window < 1000) {
          throw new Error("RATE_LIMIT_LOGIN_WINDOW_MS must be at least 1000");
        }
        return window;
      }),

    RATE_LIMIT_REGISTER_MAX: z
      .string()
      .optional()
      .default("5")
      .transform((val) => {
        const limit = parseInt(val, 10);
        if (isNaN(limit) || limit < 1) {
          throw new Error("RATE_LIMIT_REGISTER_MAX must be a positive integer");
        }
        return limit;
      }),
    RATE_LIMIT_REGISTER_WINDOW_MS: z
      .string()
      .optional()
      .default("600000")
      .transform((val) => {
        const window = parseInt(val, 10);
        if (isNaN(window) || window < 1000) {
          throw new Error(
            "RATE_LIMIT_REGISTER_WINDOW_MS must be at least 1000",
          );
        }
        return window;
      }),

    RATE_LIMIT_CREATE_INTERVIEW_MAX: z
      .string()
      .optional()
      .default("10")
      .transform((val) => {
        const limit = parseInt(val, 10);
        if (isNaN(limit) || limit < 1) {
          throw new Error(
            "RATE_LIMIT_CREATE_INTERVIEW_MAX must be a positive integer",
          );
        }
        return limit;
      }),
    RATE_LIMIT_CREATE_INTERVIEW_WINDOW_MS: z
      .string()
      .optional()
      .default("600000")
      .transform((val) => {
        const window = parseInt(val, 10);
        if (isNaN(window) || window < 1000) {
          throw new Error(
            "RATE_LIMIT_CREATE_INTERVIEW_WINDOW_MS must be at least 1000",
          );
        }
        return window;
      }),

    RATE_LIMIT_AI_MAX: z
      .string()
      .optional()
      .default("5")
      .transform((val) => {
        const limit = parseInt(val, 10);
        if (isNaN(limit) || limit < 1) {
          throw new Error("RATE_LIMIT_AI_MAX must be a positive integer");
        }
        return limit;
      }),
    RATE_LIMIT_AI_WINDOW_MS: z
      .string()
      .optional()
      .default("60000")
      .transform((val) => {
        const window = parseInt(val, 10);
        if (isNaN(window) || window < 1000) {
          throw new Error("RATE_LIMIT_AI_WINDOW_MS must be at least 1000");
        }
        return window;
      }),

    RATE_LIMIT_SUBMIT_MAX: z
      .string()
      .optional()
      .default("10")
      .transform((val) => {
        const limit = parseInt(val, 10);
        if (isNaN(limit) || limit < 1) {
          throw new Error("RATE_LIMIT_SUBMIT_MAX must be a positive integer");
        }
        return limit;
      }),
    RATE_LIMIT_SUBMIT_WINDOW_MS: z
      .string()
      .optional()
      .default("60000")
      .transform((val) => {
        const window = parseInt(val, 10);
        if (isNaN(window) || window < 1000) {
          throw new Error("RATE_LIMIT_SUBMIT_WINDOW_MS must be at least 1000");
        }
        return window;
      }),

    RATE_LIMIT_PROGRESS_MAX: z
      .string()
      .optional()
      .default("30")
      .transform((val) => {
        const limit = parseInt(val, 10);
        if (isNaN(limit) || limit < 1) {
          throw new Error("RATE_LIMIT_PROGRESS_MAX must be a positive integer");
        }
        return limit;
      }),
    RATE_LIMIT_PROGRESS_WINDOW_MS: z
      .string()
      .optional()
      .default("60000")
      .transform((val) => {
        const window = parseInt(val, 10);
        if (isNaN(window) || window < 1000) {
          throw new Error(
            "RATE_LIMIT_PROGRESS_WINDOW_MS must be at least 1000",
          );
        }
        return window;
      }),

    // P4-21: chuyen giong noi thanh chu (STT). disabled = an tinh nang mic.
    STT_PROVIDER: z.enum(["gemini", "whisper", "disabled"]).default("gemini"),
    STT_GEMINI_MODEL: z.string().trim().optional().default(""),
    STT_MAX_AUDIO_BYTES: intEnvSchema("STT_MAX_AUDIO_BYTES", "2097152", 1024),
    STT_MAX_DURATION_MS: intEnvSchema("STT_MAX_DURATION_MS", "180000", 1000),
    STT_TIMEOUT_MS: intEnvSchema("STT_TIMEOUT_MS", "20000", 1000),
    // Token "suy nghĩ" của Gemini khi chép lời (08/12/2026): chép lời không cần suy nghĩ; để model tự quyết thì thời gian
    // dao động 2–15 s và đôi khi treo tới STT_TIMEOUT_MS. 0 = tắt suy nghĩ (model flash).
    STT_THINKING_BUDGET: intEnvSchema("STT_THINKING_BUDGET", "0", 0),
    DAILY_STT_QUOTA: intEnvSchema("DAILY_STT_QUOTA", "80", 1),
    RATE_LIMIT_STT_MAX: intEnvSchema("RATE_LIMIT_STT_MAX", "20", 1),
    RATE_LIMIT_STT_WINDOW_MS: intEnvSchema("RATE_LIMIT_STT_WINDOW_MS", "60000", 1000),
    WHISPER_SERVICE_URL: z.string().trim().optional().default(""),
    WHISPER_SERVICE_TOKEN: z.string().trim().optional().default(""),

    // CALL-1 C3: nguoi phong van ao (Ditto hoac LiveTalking + MuseTalk tren VM GPU, cung API). disabled = client dung che do du phong
    // (anh tinh + giong trinh duyet). VM chi bat khi code/demo: xem scripts/avatar-server/README.md.
    AVATAR_PROVIDER: z.enum(["livetalking", "disabled"]).default("disabled"),
    AVATAR_SERVER_URL: z.string().trim().optional().default(""),
    // Trung noi dung file ~/.config/avatar-server/api-token (avatar-server.sh tu sinh); gui trong header X-Avatar-Token.
    AVATAR_SERVER_TOKEN: z.string().trim().optional().default(""),
    AVATAR_TIMEOUT_MS: intEnvSchema("AVATAR_TIMEOUT_MS", "10000", 1000),
    // Giong doc cau hoi (Google Cloud Text-to-Speech). Mac dinh giong nam Charon, khop nguoi phong van interviewer_lead_m.
    AVATAR_TTS_VOICE_VI: z.string().trim().min(1).default("vi-VN-Chirp3-HD-Charon"), // giọng nam: người phỏng vấn interviewer_lead_m (07/12/2026)
    AVATAR_TTS_VOICE_EN: z.string().trim().min(1).default("en-US-Chirp3-HD-Charon"),
    // De trong thi dung VERTEX_KEY_FILE / VERTEX_PROJECT_ID (cung service account voi Gemini Vertex).
    AVATAR_TTS_KEY_FILE: z.string().trim().optional().default(""),
    AVATAR_TTS_PROJECT_ID: z.string().trim().optional().default(""),
    AVATAR_MAX_SPEAK_CHARS: intEnvSchema("AVATAR_MAX_SPEAK_CHARS", "1500", 100),
    RATE_LIMIT_AVATAR_MAX: intEnvSchema("RATE_LIMIT_AVATAR_MAX", "30", 1),
    RATE_LIMIT_AVATAR_WINDOW_MS: intEnvSchema("RATE_LIMIT_AVATAR_WINDOW_MS", "60000", 1000),
    // AVATAR-1: admin bat/tat may GPU tren giao dien (/admin/avatar-server) qua Compute Engine API.
    // Mot VM co dinh (tao 1 lan bang avatar-server.sh start), Bat = start, Tat = stop. Service account rieng: avatar-server.sh make-admin-sa.
    // AVATAR_GCP_ZONES chi de tim VM dang o zone nao.
    AVATAR_VM_CONTROL: z.enum(["enabled", "disabled"]).default("disabled"),
    AVATAR_GCP_KEY_FILE: z.string().trim().optional().default(""),
    AVATAR_GCP_PROJECT: z.string().trim().optional().default(""),
    AVATAR_GCP_ZONES: z.string().trim().min(1).default("asia-southeast1-b,asia-southeast1-a,asia-southeast1-c"),
    AVATAR_VM_NAME: z.string().trim().min(1).default("livetalking"),

    // P1-26: Document intake (JD/CV upload, fit assessment creation)
    RATE_LIMIT_INTAKE_MAX: z
      .string()
      .optional()
      .default("10")
      .transform((val) => {
        const limit = parseInt(val, 10);
        if (isNaN(limit) || limit < 1) {
          throw new Error("RATE_LIMIT_INTAKE_MAX must be a positive integer");
        }
        return limit;
      }),
    RATE_LIMIT_INTAKE_WINDOW_MS: z
      .string()
      .optional()
      .default("60000")
      .transform((val) => {
        const window = parseInt(val, 10);
        if (isNaN(window) || window < 1000) {
          throw new Error("RATE_LIMIT_INTAKE_WINDOW_MS must be at least 1000");
        }
        return window;
      }),
  })
  .superRefine((data, ctx) => {
    if (data.RETENTION_MUTATION_ENABLED && !data.RETENTION_APPROVAL_ID) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["RETENTION_APPROVAL_ID"],
        message: "Approved Product/Legal policy reference required",
      });
    }
    if (data.AVATAR_PROVIDER === "livetalking" && !/^https?:\/\/.+/.test(data.AVATAR_SERVER_URL)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["AVATAR_SERVER_URL"],
        message: "AVATAR_PROVIDER=livetalking requires AVATAR_SERVER_URL (http://<IP tĩnh>:8010)",
      });
    }
    if (data.AVATAR_PROVIDER === "livetalking" && data.AVATAR_SERVER_TOKEN.length < 16) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["AVATAR_SERVER_TOKEN"],
        message: "AVATAR_PROVIDER=livetalking requires AVATAR_SERVER_TOKEN (~/.config/avatar-server/api-token)",
      });
    }
    if (data.AVATAR_VM_CONTROL === "enabled" && !data.AVATAR_GCP_PROJECT) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["AVATAR_GCP_PROJECT"],
        message: "AVATAR_VM_CONTROL=enabled requires AVATAR_GCP_PROJECT",
      });
    }
    if (data.GEMINI_BACKEND === "vertex" && !data.VERTEX_PROJECT_ID) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["VERTEX_PROJECT_ID"],
        message: "GEMINI_BACKEND=vertex requires VERTEX_PROJECT_ID",
      });
    }
    if (data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different",
        path: ["JWT_REFRESH_SECRET"],
      });
    }

    if (data.PASSWORD_RESET_SECRET === data.JWT_ACCESS_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "PASSWORD_RESET_SECRET and JWT_ACCESS_SECRET must be different",
        path: ["PASSWORD_RESET_SECRET"],
      });
    }

    if (data.PASSWORD_RESET_SECRET === data.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "PASSWORD_RESET_SECRET and JWT_REFRESH_SECRET must be different",
        path: ["PASSWORD_RESET_SECRET"],
      });
    }

    if (data.NODE_ENV === "production") {
      let mongoPassword = "";
      try {
        const uri = new URL(data.MONGODB_URI);
        mongoPassword = decodeURIComponent(uri.password);
        if (
          !["mongodb:", "mongodb+srv:"].includes(uri.protocol) ||
          !uri.username ||
          !mongoPassword ||
          uri.pathname === "/" ||
          !uri.pathname ||
          isPlaceholder(uri.username) ||
          isPlaceholder(mongoPassword) ||
          ["localhost", "127.0.0.1", "[::1]"].includes(uri.hostname)
        )
          throw new Error();
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["MONGODB_URI"],
          message:
            "MONGODB_URI must specify a production database and non-placeholder runtime credentials",
        });
      }
      const credentials: Record<string, string> = {
        JWT_ACCESS_SECRET: data.JWT_ACCESS_SECRET,
        JWT_REFRESH_SECRET: data.JWT_REFRESH_SECRET,
        PASSWORD_RESET_SECRET: data.PASSWORD_RESET_SECRET,
        SMTP_PASS: data.SMTP_PASS,
        // VERTEX-1: chay qua Vertex thi xac thuc bang service account, khong can API key AI Studio.
        ...(data.GEMINI_BACKEND === "aistudio" ? { GEMINI_API_KEY: data.GEMINI_API_KEY } : {}),
        MONGODB_URI: mongoPassword,
      };
      const used = new Set<string>();
      for (const [name, value] of Object.entries(credentials)) {
        if (!value.trim() || isPlaceholder(value) || value !== value.trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [name],
            message: `${name} requires a non-placeholder production secret`,
          });
        }
        if (value && used.has(value)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [name],
            message:
              "Production credentials must be different for every purpose",
          });
        }
        used.add(value);
      }
      if (data.CORS_ALLOWED_ORIGINS.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "CORS_ALLOWED_ORIGINS must contain at least one origin in production",
          path: ["CORS_ALLOWED_ORIGINS"],
        });
      }

      for (const origin of data.CORS_ALLOWED_ORIGINS) {
        const parsedOrigin = new URL(origin);
        const hostname = parsedOrigin.hostname.toLowerCase();
        if (parsedOrigin.protocol !== "https:") {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "CORS_ALLOWED_ORIGINS must use HTTPS in production",
            path: ["CORS_ALLOWED_ORIGINS"],
          });
        }
        if (
          hostname === "localhost" ||
          hostname === "127.0.0.1" ||
          hostname === "[::1]"
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              "CORS_ALLOWED_ORIGINS cannot contain loopback origins in production",
            path: ["CORS_ALLOWED_ORIGINS"],
          });
        }
      }

      if (placeholderSecrets.has(data.JWT_ACCESS_SECRET)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "JWT_ACCESS_SECRET cannot use default placeholder in production",
          path: ["JWT_ACCESS_SECRET"],
        });
      }

      if (placeholderSecrets.has(data.JWT_REFRESH_SECRET)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "JWT_REFRESH_SECRET cannot use default placeholder in production",
          path: ["JWT_REFRESH_SECRET"],
        });
      }

      if (
        placeholderSecrets.has(data.PASSWORD_RESET_SECRET) ||
        data.PASSWORD_RESET_SECRET ===
          "default_password_reset_secret_key_at_least_32_characters_long_12345"
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "PASSWORD_RESET_SECRET cannot use default placeholder in production",
          path: ["PASSWORD_RESET_SECRET"],
        });
      }

      if (!data.SMTP_HOST || data.SMTP_HOST === "localhost") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "SMTP_HOST is required in production",
          path: ["SMTP_HOST"],
        });
      }

      if (!data.SMTP_USER) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "SMTP_USER is required in production",
          path: ["SMTP_USER"],
        });
      }

      if (!data.SMTP_PASS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "SMTP_PASS is required in production",
          path: ["SMTP_PASS"],
        });
      }

      if (!data.SMTP_FROM) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "SMTP_FROM is required in production",
          path: ["SMTP_FROM"],
        });
      }

      if (placeholderSmtpValues.has(data.SMTP_HOST)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "SMTP_HOST cannot use an example placeholder in production",
          path: ["SMTP_HOST"],
        });
      }

      if (placeholderSmtpValues.has(data.SMTP_USER)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "SMTP_USER cannot use an example placeholder in production",
          path: ["SMTP_USER"],
        });
      }

      if (placeholderSmtpValues.has(data.SMTP_PASS)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "SMTP_PASS cannot use an example placeholder in production",
          path: ["SMTP_PASS"],
        });
      }

      if (placeholderSmtpValues.has(data.SMTP_FROM)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "SMTP_FROM cannot use an example placeholder in production",
          path: ["SMTP_FROM"],
        });
      }
    }
  });

export interface AppEnv {
  NODE_ENV: "development" | "production" | "test";
  CORS_ALLOWED_ORIGINS: string[];
  JSON_BODY_LIMIT: number;
  FORM_BODY_LIMIT: number;
  TRUST_PROXY_HOPS: number;
  PORT: number;
  MONGODB_URI: string;
  GEMINI_API_KEY: string;
  GEMINI_BACKEND: "aistudio" | "vertex";
  VERTEX_PROJECT_ID: string;
  VERTEX_LOCATION: string;
  VERTEX_KEY_FILE: string;
  VERTEX_GEMINI_MODEL: string;
  /** Model THỰC SỰ được gọi: = VERTEX_GEMINI_MODEL khi GEMINI_BACKEND=vertex (getEnv tự thay), ngược lại giá trị trong .env. */
  GEMINI_MODEL: string;
  GEMINI_TEMPERATURE: number;
  /** FITJ-1: model cho bóc tách CV/JD; chuỗi rỗng = dùng GEMINI_MODEL. */
  GEMINI_EXTRACTION_MODEL: string;
  /** FITJ-1: nhiệt độ cho bóc tách CV/JD; null = dùng GEMINI_TEMPERATURE. */
  GEMINI_EXTRACTION_TEMPERATURE: number | null;
  /** FITJ-3: bật người phán từng yêu cầu khi tạo báo cáo Fit (false = chỉ công thức). */
  FIT_JUDGE_ENABLED: boolean;
  /** FITJ-3: model cho người phán; chuỗi rỗng = dùng GEMINI_MODEL. */
  GEMINI_FIT_JUDGE_MODEL: string;
  /** FITJ-3: nhiệt độ cho người phán; null = dùng GEMINI_TEMPERATURE. */
  GEMINI_FIT_JUDGE_TEMPERATURE: number | null;
  GEMINI_MAX_OUTPUT_TOKENS_GENERATION: number;
  GEMINI_MAX_OUTPUT_TOKENS_EVALUATION: number;
  GEMINI_MAX_OUTPUT_TOKENS_EXTRACTION: number;
  GEMINI_THINKING_BUDGET: number;
  RETENTION_MUTATION_ENABLED: boolean;
  RETENTION_APPROVAL_ID: string;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  JWT_ACCESS_EXPIRES_IN: string;
  JWT_REFRESH_EXPIRES_IN: string;
  BCRYPT_SALT_ROUNDS: number;
  PASSWORD_RESET_SECRET: string;
  GOOGLE_CLIENT_ID: string;
  SMTP_HOST: string;
  SMTP_PORT: number;
  SMTP_SECURE: boolean;
  SMTP_USER: string;
  SMTP_PASS: string;
  SMTP_FROM: string;

  // QUO-01: Daily quota
  DAILY_INTERVIEW_QUOTA: number;
  INTERVIEW_INACTIVITY_HOURS: number;
  QUOTA_TIMEZONE: string;

  // P1-26: Separate daily AI quota for document intake
  DAILY_INTAKE_QUOTA: number;

  // QUO-01: Rate limiting
  RATE_LIMIT_LOGIN_MAX: number;
  RATE_LIMIT_LOGIN_WINDOW_MS: number;

  RATE_LIMIT_REGISTER_MAX: number;
  RATE_LIMIT_REGISTER_WINDOW_MS: number;

  RATE_LIMIT_CREATE_INTERVIEW_MAX: number;
  RATE_LIMIT_CREATE_INTERVIEW_WINDOW_MS: number;

  RATE_LIMIT_AI_MAX: number;
  RATE_LIMIT_AI_WINDOW_MS: number;

  RATE_LIMIT_SUBMIT_MAX: number;
  RATE_LIMIT_SUBMIT_WINDOW_MS: number;

  RATE_LIMIT_PROGRESS_MAX: number;
  RATE_LIMIT_PROGRESS_WINDOW_MS: number;

  RATE_LIMIT_INTAKE_MAX: number;
  RATE_LIMIT_INTAKE_WINDOW_MS: number;

  STT_PROVIDER: "gemini" | "whisper" | "disabled";
  STT_GEMINI_MODEL: string;
  STT_MAX_AUDIO_BYTES: number;
  STT_MAX_DURATION_MS: number;
  STT_TIMEOUT_MS: number;
  STT_THINKING_BUDGET: number;
  DAILY_STT_QUOTA: number;
  RATE_LIMIT_STT_MAX: number;
  RATE_LIMIT_STT_WINDOW_MS: number;
  WHISPER_SERVICE_URL: string;
  WHISPER_SERVICE_TOKEN: string;

  AVATAR_PROVIDER: "livetalking" | "disabled";
  AVATAR_SERVER_URL: string;
  AVATAR_SERVER_TOKEN: string;
  AVATAR_TIMEOUT_MS: number;
  AVATAR_TTS_VOICE_VI: string;
  AVATAR_TTS_VOICE_EN: string;
  AVATAR_TTS_KEY_FILE: string;
  AVATAR_TTS_PROJECT_ID: string;
  AVATAR_MAX_SPEAK_CHARS: number;
  RATE_LIMIT_AVATAR_MAX: number;
  RATE_LIMIT_AVATAR_WINDOW_MS: number;
  AVATAR_VM_CONTROL: "enabled" | "disabled";
  AVATAR_GCP_KEY_FILE: string;
  AVATAR_GCP_PROJECT: string;
  AVATAR_GCP_ZONES: string;
  AVATAR_VM_NAME: string;
}

let dotenvLoaded = false;
export const getEnv = (): AppEnv => {
  if (
    !dotenvLoaded &&
    !["production", "test"].includes(process.env.NODE_ENV ?? "")
  ) {
    dotenv.config({ quiet: true });
    dotenvLoaded = true;
  }
  if (process.env.NODE_ENV === "production") {
    const forbidden = [
      "MONGODB_MIGRATION_URI",
      "MONGO_MIGRATION_PASSWORD",
      "DEPLOY_TOKEN",
      "DEPLOY_SSH_KEY",
      "SERVER_SSH_KEY",
      "SERVER_PASSWORD",
      "GITHUB_TOKEN",
      "GH_TOKEN",
      "AWS_ACCESS_KEY_ID",
      "AWS_SECRET_ACCESS_KEY",
      "AZURE_CLIENT_SECRET",
      "GOOGLE_APPLICATION_CREDENTIALS",
    ];
    if (forbidden.some((key) => Boolean(process.env[key]))) {
      throw new Error(
        "Environment validation failed: deploy/migration credentials must not enter the application process",
      );
    }
  }
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const errorMessages = result.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Environment validation failed: ${errorMessages}`);
  }
  const env = result.data as AppEnv;
  // VERTEX-1: moi noi doc GEMINI_MODEL (provider AI, STT, scoring-eval, ghi model vao phien) tu dung dung model cua
  // duong dang goi -> doi GEMINI_BACKEND la doi ca model, chi sua mot dong .env.
  if (env.GEMINI_BACKEND === "vertex") env.GEMINI_MODEL = env.VERTEX_GEMINI_MODEL;
  return env;
};
