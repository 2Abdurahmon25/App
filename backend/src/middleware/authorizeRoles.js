export default function authorizeRoles(...allowedRoles) {
  return function roleAuthorization(req, res, next) {
    if (!req.user) {
      return res.status(401).json({ message: "Tizimga kirish talab qilinadi." });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: "Bu sahifaga kirish uchun ruxsatingiz yo‘q." });
    }

    return next();
  };
}
