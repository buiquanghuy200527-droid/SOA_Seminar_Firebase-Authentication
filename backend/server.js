/**
 * Điểm khởi động. Xác minh token chỉ cần projectId (Admin SDK tự lấy public key của Google).
 * Muốn backend đọc được allowlist trong Firestore thì đặt thêm service account:
 *   - file backend/serviceAccountKey.json  (đã nằm trong .gitignore), hoặc
 *   - biến GOOGLE_APPLICATION_CREDENTIALS trỏ tới file key.
 */
const fs = require("fs");
const path = require("path");
const admin = require("firebase-admin");
const config = require("./src/config");
const { createApp } = require("./src/app");

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || path.join(__dirname, "serviceAccountKey.json");
const hasKey = fs.existsSync(keyPath);

admin.initializeApp(
  hasKey
    ? { credential: admin.credential.cert(require(path.resolve(keyPath))), projectId: config.projectId }
    : { projectId: config.projectId }
);

const validRole = (r) => (r === "student" || r === "lecturer" ? r : null);
const store = hasKey
  ? {
      async getAllowlistRole(email) {
        const snap = await admin.firestore().doc(`allowlist/${email}`).get();
        return snap.exists ? validRole(snap.data().role) : null;
      },
      async getDemoRole(uid) {
        const snap = await admin.firestore().doc(`roles/${uid}`).get();
        return snap.exists ? validRole(snap.data().role) : null;
      },
    }
  : null;

const app = createApp({
  verifyIdToken: (t) => admin.auth().verifyIdToken(t),
  store,
  config,
});

app.listen(config.port, () => {
  console.log(`Backend chạy tại http://localhost:${config.port}  (project: ${config.projectId})`);
  console.log(hasKey
    ? "Đã tìm thấy service account → đọc được allowlist trong Firestore."
    : "Không có service account → chỉ xét tên miền / danh sách demo (allowlist bị bỏ qua).");
});
