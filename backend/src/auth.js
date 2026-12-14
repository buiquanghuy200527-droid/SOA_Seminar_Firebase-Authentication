/**
 *  verifyToken  → 401 nếu thiếu / sai / hết hạn token
 *  requireRole  → 403 nếu đã đăng nhập nhưng không đúng vai trò
 */
const { resolveRole } = require("./roles");

const ERROR_MESSAGES = {
  "auth/id-token-expired": "Token đã hết hạn (ID Token chỉ sống 1 giờ). Hãy lấy token mới.",
  "auth/argument-error": "Token sai định dạng (không phải JWT hợp lệ).",
  "auth/invalid-id-token": "Token không hợp lệ (sai chữ ký / sai project / bị sửa).",
  "auth/id-token-revoked": "Token đã bị thu hồi.",
};

function verifyToken(deps) {
  return async (req, res, next) => {
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "unauthorized",
        message: 'Thiếu header "Authorization: Bearer <ID Token>".',
      });
    }
    const idToken = header.slice("Bearer ".length).trim();

    let decoded;
    try {
      decoded = await deps.verifyIdToken(idToken);
    } catch (e) {
      return res.status(401).json({
        error: "unauthorized",
        message: ERROR_MESSAGES[e.code] || "Token không hợp lệ hoặc đã hết hạn.",
        code: e.code || null,
      });
    }

    try {
      const { role, roleSource } = await resolveRole(decoded, deps.store, deps.config);
      req.user = {
        uid: decoded.uid || decoded.user_id,
        email: decoded.email || null,
        emailVerified: decoded.email_verified === true,
        provider: decoded.firebase?.sign_in_provider || null,
        role,
        roleSource,
        expiresAt: decoded.exp,
      };
      return next();
    } catch (e) {
      // Lỗi đọc Firestore là lỗi của server, không phải của token.
      return res.status(500).json({ error: "role_lookup_failed", message: String(e.message || e) });
    }
  };
}

const requireRole = (...roles) => (req, res, next) => {
  if (req.user && roles.includes(req.user.role)) return next();
  return res.status(403).json({
    error: "forbidden",
    message: `Bạn đã đăng nhập nhưng vai trò "${req.user?.role}" không được phép. Cần: ${roles.join(" hoặc ")}.`,
    yourRole: req.user?.role,
    roleSource: req.user?.roleSource,
  });
};

module.exports = { verifyToken, requireRole };
