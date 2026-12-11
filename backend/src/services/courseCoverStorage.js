import { mkdir, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

export const courseCoverDirectory = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../uploads/course-covers",
);

const imageTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

export class CourseCoverValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "CourseCoverValidationError";
  }
}

export function isStoredCourseCover(filename) {
  return typeof filename === "string"
    && /^[\da-f-]{36}\.(jpg|png|webp)$/i.test(filename);
}

function getImageExtension(file) {
  const buffer = file?.buffer;
  if (!Buffer.isBuffer(buffer)) return null;

  if (
    buffer.length >= 3
    && buffer[0] === 0xff
    && buffer[1] === 0xd8
    && buffer[2] === 0xff
  ) {
    return file.mimetype === "image/jpeg" ? "jpg" : null;
  }

  if (
    buffer.length >= 8
    && buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    )
  ) {
    return file.mimetype === "image/png" ? "png" : null;
  }

  if (
    buffer.length >= 12
    && buffer.toString("ascii", 0, 4) === "RIFF"
    && buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return file.mimetype === "image/webp" ? "webp" : null;
  }

  return null;
}

export async function saveCourseCover(file) {
  const extension = getImageExtension(file);
  if (!extension || imageTypes.get(file.mimetype) !== extension) {
    throw new CourseCoverValidationError(
      "Muqova JPEG, PNG yoki WebP formatidagi haqiqiy rasm bo‘lishi kerak.",
    );
  }

  await mkdir(courseCoverDirectory, { recursive: true, mode: 0o750 });
  const filename = `${randomUUID()}.${extension}`;
  await writeFile(resolve(courseCoverDirectory, filename), file.buffer, {
    flag: "wx",
    mode: 0o640,
  });
  return filename;
}

export async function removeCourseCover(filename) {
  if (!isStoredCourseCover(filename)) return;

  try {
    await unlink(resolve(courseCoverDirectory, filename));
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
}
