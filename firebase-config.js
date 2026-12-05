/* ============================================================
   CẤU HÌNH FIREBASE
   Dán đoạn firebaseConfig lấy từ Firebase Console vào đây.
   Giá trị trong này KHÔNG phải bí mật — Firebase thiết kế để lộ
   công khai; phần bảo vệ nằm ở Firestore Rules (tệp firestore.rules).
   Để nguyên null thì trang chạy offline như bình thường.
   ============================================================ */
window.FIREBASE_CONFIG = null;

/* Ví dụ sau khi dán:
window.FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "english-lab-xxxx.firebaseapp.com",
  projectId: "english-lab-xxxx",
  storageBucket: "english-lab-xxxx.firebasestorage.app",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abc123"
};
*/
