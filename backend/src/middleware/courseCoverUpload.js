import multer from "multer";

const maxFileSize = 5 * 1024 * 1024;
const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

class UnsupportedCourseCoverTypeError extends Error {}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxFileSize,
    files: 1,
    fields: 12,
    fieldSize: 100 * 1024,
    parts: 13,
  },
  fileFilter(req, file, callback) {
    if (!allowedMimeTypes.has(file.mimetype)) {
      callback(new UnsupportedCourseCoverTypeError(
        "Muqova JPEG, PNG yoki WebP formatida bo‘lishi kerak.",
      ));
      return;
    }

    callback(null, true);
  },
});

export default function courseCoverUpload(req, res, next) {
  upload.single("coverImage")(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError) {
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      const message = error.code === "LIMIT_FILE_SIZE"
        ? "Muqova hajmi 5 MB dan oshmasligi kerak."
        : "Muqova yuklash so‘rovi noto‘g‘ri.";
      return res.status(status).json({ message });
    }

    if (error instanceof UnsupportedCourseCoverTypeError) {
      return res.status(400).json({ message: error.message });
    }

    return next(error);
  });
}
