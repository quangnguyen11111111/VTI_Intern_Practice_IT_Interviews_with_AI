// Tác dụng: Chép tài nguyên chạy Silero VAD (CALL-1 C5) từ node_modules sang public/vad/ để tự host (không dùng CDN,
//   CSP chỉ cần 'self'): worklet của @ricky0123/vad-web, model silero_vad_v5.onnx, ONNX Runtime Web (.mjs + .wasm).
//   Chạy tự động trước `npm run dev` / `npm run build` (predev, prebuild). public/vad/ nằm trong .gitignore (~17 MB).
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'vad');
const vad = join(root, 'node_modules', '@ricky0123', 'vad-web', 'dist');
const ort = join(root, 'node_modules', 'onnxruntime-web', 'dist');
const files = [
  [vad, 'vad.worklet.bundle.min.js'],
  [vad, 'silero_vad_v5.onnx'],
  [ort, 'ort-wasm-simd-threaded.mjs'],
  [ort, 'ort-wasm-simd-threaded.wasm'],
];

mkdirSync(out, { recursive: true });
for (const [dir, name] of files) {
  const src = join(dir, name);
  if (!existsSync(src)) {
    console.error(`[copy-vad-assets] thiếu ${src} (chạy npm install)`);
    process.exit(1);
  }
  const dst = join(out, name);
  // Bỏ qua nếu đã có bản giống (cùng kích thước, không cũ hơn)
  if (existsSync(dst) && statSync(dst).size === statSync(src).size && statSync(dst).mtimeMs >= statSync(src).mtimeMs) continue;
  copyFileSync(src, dst);
}
console.log(`[copy-vad-assets] public/vad/ sẵn sàng (${files.length} file)`);
