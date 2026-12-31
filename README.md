# Lingua — Tiếng Anh CEFR & IT English

Ứng dụng học tiếng Anh toàn diện dành cho người Việt, kết hợp lộ trình **General English theo chuẩn CEFR (A1 → C2)** và **IT English (Tiếng Anh Công nghệ Thông tin)**, hỗ trợ Web, PWA cài đặt như ứng dụng gốc và đóng gói di động bằng Capacitor (Android / iOS).

---

## Tính năng chính

- **Kiểm tra đầu vào 20 câu (6 trình độ CEFR)**: Đánh giá nhanh trình độ hiện tại từ A1 đến C2 và gợi ý bài học phù hợp.
- **Hai nhánh lộ trình song song**:
  - **General English**: Lộ trình bài bản từ A1 đến C2 với Từ vựng, Ngữ pháp giải thích tiếng Việt, 4 kỹ năng (Nghe · Đọc · Nói · Viết) và 5 dạng bài tập tương tác.
  - **IT English**: Từ vựng, bài đọc tài liệu kỹ thuật (API, Git, Cloud, Testing, Architecture…) và bộ **Sổ tay câu mẫu IT (Cheat Sheet)** dùng nhanh khi họp stand-up, review code hay viết tài liệu.
- **Ôn tập từ vựng thông minh (Spaced Repetition)**: Flashcard tổng hợp từ vựng cả 2 nhánh học, tự động tính lịch ôn tập lặp lại ngắt quãng.
- **Gia sư AI (AI Tutor)**: Hỗ trợ sửa lỗi câu, giải thích ngữ pháp, gợi ý từ vựng IT và luyện hội thoại. Hoạt động ngay bằng chế độ tích hợp sẵn, đồng thời hỗ trợ kết nối Proxy máy chủ (`/api/tutor`) hoặc API key cá nhân (Gemini, OpenAI, Groq, DeepSeek).
- **Đồng bộ tài khoản & tiến độ**: Lưu cục bộ trên trình duyệt ở chế độ local, hoặc đăng ký/đăng nhập đồng bộ đa thiết bị với PostgreSQL (Neon) + Vercel Serverless API.
- **Trải nghiệm thân thiện**: Light Mode / Dark Mode, 3 cỡ chữ giao diện (`Bình thường`, `Lớn`, `Rất lớn`), thanh điều hướng dưới cùng trên di động và PWA có thể cài ra màn hình chính.

---

## Cấu trúc thư mục

```text
.
├── api/                         # Backend API (Vercel Serverless & Local Node server)
│   ├── _lib/
│   │   ├── db.js                # Kết nối Neon PostgreSQL, cache ensureSchema & dọn session
│   │   ├── http.js              # Helpers JSON, đọc body giới hạn kích thước, parse/build cookie
│   │   ├── rateLimit.js         # Giới hạn tần suất in-memory chống spam/brute-force
│   │   └── session.js           # Xác thực cookie phiên (SHA-256 token_hash)
│   ├── auth/
│   │   └── [action].js          # Route /api/auth/:action (Vercel dynamic route)
│   ├── auth.js                  # Đăng ký, đăng nhập, đăng xuất, kiểm tra phiên
│   ├── progress.js              # GET / PUT tiến độ học tập (tối đa 1MB)
│   ├── tutor.js                 # Proxy AI Tutor (OpenAI / Gemini / fallback tích hợp)
│   └── server.mjs               # Server Node.js cục bộ phục vụ API + bản build dist/
├── public/                      # Tài nguyên tĩnh, fonts, icons & PWA
│   ├── fonts/                   # Be Vietnam Pro & Noto Sans (Vietnamese WOFF2)
│   ├── icons/                   # Icon PNG 192/512 (any & maskable)
│   ├── manifest.webmanifest     # Web App Manifest
│   └── sw.js                    # Service Worker (Network-First + Stale-While-Revalidate)
├── src/
│   ├── components/              # Các component UI độc lập
│   │   ├── AITutorModal.jsx
│   │   ├── AuthModal.jsx
│   │   ├── DashboardPage.jsx
│   │   ├── LessonModal.jsx
│   │   ├── Modal.jsx            # Modal chuẩn & MarkdownText render React thuần
│   │   ├── PlacementTest.jsx
│   │   ├── RoadmapPage.jsx
│   │   ├── SecondaryPages.jsx   # ProgressPage, ProfilePage, CheatSheetPage
│   │   └── VocabularyReview.jsx
│   ├── config/
│   │   └── env.js               # Cấu hình API_ENABLED & API_BASE_URL (Web + Capacitor)
│   ├── data/
│   │   ├── catalog.js           # Danh mục tổng hợp 2 khóa, ALL_VOCABULARY & searchUnits
│   │   ├── course.json          # Dữ liệu khóa General English (A1–C2)
│   │   └── it-course.json       # Dữ liệu khóa IT English
│   ├── hooks/                   # Custom hooks (useAuthProgress, useTheme, useToast, usePwaInstall)
│   ├── services/                # Tầng gọi API & trình duyệt (http, auth, progress, speech, tutor)
│   ├── styles/                  # CSS tách module sạch sẽ
│   │   ├── tokens.css           # Font-face, biến màu Light/Dark, thang cỡ chữ, reduced-motion
│   │   ├── base.css             # Reset, typography, button/input chuẩn & touch target mobile
│   │   ├── layout.css           # Shell, sidebar, topbar, search, mobile nav, toast, PWA
│   │   └── components.css       # Styling toàn bộ trang & modal
│   ├── App.jsx
│   └── main.jsx
├── android/                     # Dự án Capacitor Android (đã bật INTERNET & RECORD_AUDIO)
├── ios/                         # Dự án Capacitor iOS (đã bật quyền Micro & Speech Recognition)
├── capacitor.config.json        # Cấu hình Capacitor
├── vercel.json                  # Cấu hình build và thư mục output dist/ trên Vercel
└── vite.config.js               # Cấu hình Vite & proxy /api -> localhost:4174
```

---

## Biến môi trường

Sao chép `.env.example` thành `.env` khi chạy chế độ full-stack hoặc cấu hình trong Vercel **Settings → Environment Variables**:

| Biến | Phạm vi | Mô tả |
| --- | --- | --- |
| `DATABASE_URL` | Server | Chuỗi kết nối Neon PostgreSQL (tuyệt đối không đặt tiền tố `VITE_`). |
| `OPENAI_API_KEY` | Server | API key OpenAI cho `/api/tutor` (tùy chọn). |
| `OPENAI_MODEL` | Server | Tên model OpenAI, ví dụ `gpt-4o-mini` (tùy chọn). |
| `OPENAI_BASE_URL` | Server | Endpoint tương thích OpenAI nếu dùng nhà cung cấp khác (tùy chọn). |
| `GEMINI_API_KEY` | Server | API key Google Gemini cho `/api/tutor` (tùy chọn). |
| `GEMINI_MODEL` | Server | Tên model Gemini, ví dụ `gemini-2.5-flash` (tùy chọn). |
| `TUTOR_REQUIRE_AUTH` | Server | Đặt `true` nếu muốn bắt buộc đăng nhập mới được gọi `/api/tutor`. |
| `CORS_ALLOWED_ORIGINS` | Server | Danh sách origin bổ sung được phép gọi API kèm cookie (ngăn cách bằng dấu phẩy, kết hợp sẵn các origin mặc định của Capacitor & localhost). |
| `PORT` | Server | Cổng cho `api/server.mjs` khi chạy local (mặc định `4174`). |
| `VITE_AUTH_MODE` | Client | Đặt `production` để bật đồng bộ tài khoản & tiến độ qua `/api/*`; bỏ trống để chạy chế độ cục bộ (`localStorage`). |
| `VITE_API_BASE_URL` | Client | Domain backend khi đóng gói Capacitor Android/iOS (ví dụ `https://lingua.vercel.app`). Để trống trên Web cùng origin. |

---

## Hướng dẫn chạy cục bộ (Local Development)

### 1. Cài đặt phụ thuộc

```bash
npm install
```

### 2. Chế độ phát triển (Frontend + API riêng biệt — khuyến nghị)

Mở 2 terminal song song:

```bash
# Terminal 1: Chạy Backend API tại http://localhost:4174
npm run start:api

# Terminal 2: Chạy Vite Dev Server (tự proxy /api/* sang localhost:4174)
npm run dev
```

*(Nếu không cần backend database, bạn chỉ cần chạy `npm run dev` để sử dụng ngay chế độ học cục bộ.)*

### 3. Chạy bản production đầy đủ tại máy cục bộ

```bash
npm run build
npm run dev:full
```

Lệnh `npm run dev:full` chạy `node api/server.mjs` để phục vụ đồng thời thư mục tĩnh `dist/` và các route `/api/*` tại cổng `PORT` (mặc định `4174`).

### 4. Kiểm tra chất lượng mã nguồn

```bash
npm run lint
npm run format:check
```

---

## Deploy lên Vercel + Neon PostgreSQL

1. Tạo cơ sở dữ liệu PostgreSQL trên [Neon](https://neon.tech/) và lấy chuỗi kết nối `DATABASE_URL`.
2. Import kho mã nguồn vào [Vercel](https://vercel.com/) — Vercel sẽ tự nhận cấu hình từ `vercel.json` (build frontend ra `dist/` và triển khai Serverless Functions trong `api/`).
3. Trong **Project Settings → Environment Variables**, cấu hình:
   - `DATABASE_URL` = chuỗi kết nối Neon
   - `VITE_AUTH_MODE` = `production`
   - *(Tùy chọn)* `GEMINI_API_KEY` / `OPENAI_API_KEY` nếu muốn bật Gia sư AI phía máy chủ
4. Deploy lại dự án. Bảng `users`, `sessions` và `learning_progress` sẽ được khởi tạo tự động ngay ở request đầu tiên.

Xem thêm chi tiết vận hành tại [`DEPLOYMENT.md`](./DEPLOYMENT.md).

---

## Đồng bộ ứng dụng di động (Capacitor Android / iOS)

1. Cấu hình `VITE_API_BASE_URL` trỏ về domain Vercel đã deploy (nếu muốn đồng bộ tài khoản trên mobile) và `VITE_AUTH_MODE=production`.
2. Build bản web và đồng bộ sang native project:

```bash
npm run cap:sync
```

3. Mở dự án trong Android Studio hoặc Xcode để build / chạy thử trên thiết bị:

```bash
# Android (đã cấu hình sẵn quyền INTERNET và RECORD_AUDIO)
npm run cap:open:android

# iOS (đã cấu hình sẵn NSMicrophoneUsageDescription & NSSpeechRecognitionUsageDescription)
npm run cap:open:ios
```
