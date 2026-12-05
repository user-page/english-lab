# English Lab

Phòng luyện tiếng Anh cá nhân: Dictation Lab, Vocabulary Arena, Grammar Quest,
Phrasal Verb Lab, Review Center (spaced repetition), Error Bank, Focus Mode,
điểm XP với bậc rank và bảng xếp hạng, nhiều tài khoản trên cùng một máy.

Trang tĩnh thuần HTML/CSS/JS — không cần build, không cần server.

## Cách đưa lên web miễn phí

### Cách 1 — Netlify Drop (nhanh nhất, khoảng 30 giây)
1. Mở https://app.netlify.com/drop và đăng nhập (tài khoản của bạn đã có sẵn).
2. Kéo cả thư mục `english-lab` này vào khung giữa trang.
3. Netlify trả về đường dẫn dạng `https://<ten-ngau-nhien>.netlify.app` — đổi tên ở
   Site configuration → Change site name.

Nếu muốn dùng đúng site đã tạo sẵn tên `english-lab-study`:
mở https://app.netlify.com/projects/english-lab-study/deploys rồi kéo thư mục vào
khung "Deploy manually".

### Cách 2 — Cloudflare Pages
1. Mở https://dash.cloudflare.com → Workers & Pages → Create → Pages →
   Upload assets.
2. Kéo thư mục vào, đặt tên project. URL sẽ là `https://<ten>.pages.dev`.

### Cách 3 — GitHub Pages
1. Tạo repository mới (public) trên GitHub.
2. Tải toàn bộ tệp trong thư mục này lên nhánh `main` (nút Add file → Upload files).
3. Settings → Pages → Source: Deploy from a branch → Branch `main`, folder `/ (root)`.
4. Sau 1–2 phút trang chạy ở `https://<tai-khoan>.github.io/<ten-repo>/`.

## Lưu ý khi chạy ngoài Claude
- Phần **Sentence Builder** chấm bài bằng AI chỉ hoạt động trong bản artifact trên
  Claude. Trên web tự host, trang tự chuyển sang chế độ đối chiếu câu mẫu kèm bảng
  tự kiểm (không lỗi, chỉ khác cách dùng).
- Âm thanh dùng bộ đọc tiếng Anh của trình duyệt (Web Speech API), chọn được
  Anh-Anh / Anh-Mỹ trong Cài đặt. Trên Safari giọng phụ thuộc hệ điều hành.
- Tiến độ lưu trong localStorage của từng trình duyệt, tách theo từng tài khoản.
  Mỗi tên miền có vùng lưu riêng, nên khi đổi sang tên miền mới hãy dùng
  Cài đặt → Sao lưu để mang dữ liệu sang.

## Cấu trúc
```
index.html      giao diện và điểm vào
styles.css      giao diện sáng/tối
app.js          engine: SRS, sinh câu hỏi, chấm bài, nhiều tài khoản
data/vocab.json      60 từ hồ sơ đầy đủ
data/spelling.json   40 từ dễ sai + 30 câu dictation + 16 cặp dễ nhầm
data/grammar.json    10 chương, 60 câu có giải thích
data/phrasal.json    40 phrasal verbs
netlify.toml    cấu hình cho Netlify (không bắt buộc)
```

## Đua rank online (tùy chọn, qua Firebase)

Mặc định trang chạy hoàn toàn trong máy: bảng xếp hạng chỉ so các tài khoản
trong cùng một trình duyệt. Muốn so điểm với người ở máy khác thì bật Firebase:

1. Vào https://console.firebase.google.com → **Add project** (tên gì cũng được),
   có thể tắt Google Analytics.
2. **Build → Authentication → Get started → Email/Password → Enable → Save**.
3. **Build → Firestore Database → Create database** → chọn **Production mode** →
   vùng gần nhất (ví dụ `asia-southeast1`).
4. Tab **Rules** của Firestore → dán toàn bộ nội dung tệp `firestore.rules`
   trong repo này → **Publish**.
5. **Project settings (bánh răng) → General → Your apps → Web `</>`** → đăng ký app →
   copy đoạn `firebaseConfig` → dán vào tệp `firebase-config.js`, thay dòng
   `window.FIREBASE_CONFIG = null;`.
6. **Authentication → Settings → Authorized domains → Add domain**, thêm tên miền
   của bạn (ví dụ `user-page.github.io` và tên miền Netlify).

Xong, mở trang → **Bảng xếp hạng → tab 🌐 Toàn cầu** → tạo tài khoản bằng email.

Ghi chú:
- Các giá trị trong `firebaseConfig` không phải bí mật; Firebase thiết kế để lộ
  công khai. Phần bảo vệ nằm ở Firestore Rules.
- SDK Firebase được đóng gói sẵn trong `vendor/firebase.js` nên trang không phụ
  thuộc CDN bên ngoài; nếu tệp đó thiếu, code tự quay về CDN của Google.
- Bản artifact trên Claude luôn chạy offline vì sandbox chặn kết nối mạng ra ngoài.
