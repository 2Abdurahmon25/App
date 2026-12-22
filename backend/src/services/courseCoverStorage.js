import { createHash, randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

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

function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }
  return { cloudName, apiKey, apiSecret };
}

function signCloudinaryParams(params, apiSecret) {
  const serialized = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(`${serialized}${apiSecret}`).digest("hex");
}

function extractCloudinaryPublicId(urlValue, cloudName) {
  if (typeof urlValue !== "string" || !cloudName) return null;
  try {
    const parsed = new URL(urlValue);
    if (
      parsed.protocol !== "https:" ||
      parsed.hostname !== "res.cloudinary.com"
    ) {
      return null;
    }
    const prefix = `/${cloudName}/image/upload/`;
    if (!parsed.pathname.startsWith(prefix)) {
      return null;
    }
    const remainder = parsed.pathname
      .slice(prefix.length)
      .replace(/^v\d+\//, "");
    const publicId = remainder.replace(/\.[a-z0-9]+$/i, "");
    return publicId.startsWith("academia/course-covers/") ? publicId : null;
  } catch {
    return null;
  }
}

export function isStoredCourseCover(filename) {
  if (typeof filename !== "string") return false;
  if (/^[\da-f-]{36}\.(jpg|png|webp)$/i.test(filename)) return true;
  const cloudinary = getCloudinaryConfig();
  return Boolean(
    cloudinary && extractCloudinaryPublicId(filename, cloudinary.cloudName),
  );
}

function getImageExtension(file) {
  const buffer = file?.buffer;
  if (!Buffer.isBuffer(buffer)) return null;

  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return file.mimetype === "image/jpeg" ? "jpg" : null;
  }

  if (
    buffer.length >= 8 &&
    buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return file.mimetype === "image/png" ? "png" : null;
  }

  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return file.mimetype === "image/webp" ? "webp" : null;
  }

  return null;
}

async function uploadToCloudinary(file, extension, cloudinary) {
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `academia/course-covers/${randomUUID()}`;
  const signature = signCloudinaryParams(
    { public_id: publicId, timestamp },
    cloudinary.apiSecret,
  );

  const form = new FormData();
  form.append(
    "file",
    new Blob([file.buffer], { type: file.mimetype }),
    `cover.${extension}`,
  );
  form.append("api_key", cloudinary.apiKey);
  form.append("timestamp", String(timestamp));
  form.append("public_id", publicId);
  form.append("signature", signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinary.cloudName)}/image/upload`,
    { method: "POST", body: form },
  );
  if (!response.ok) {
    throw new Error(`Cloudinary upload failed with status ${response.status}.`);
  }
  const payload = await response.json();
  if (
    typeof payload?.secure_url !== "string" ||
    !payload.secure_url.startsWith("https://")
  ) {
    throw new Error("Cloudinary upload did not return a valid secure URL.");
  }
  return payload.secure_url;
}

async function destroyOnCloudinary(publicId, cloudinary) {
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams(
    { public_id: publicId, timestamp },
    cloudinary.apiSecret,
  );
  const body = new URLSearchParams({
    public_id: publicId,
    api_key: cloudinary.apiKey,
    timestamp: String(timestamp),
    signature,
  });

  await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinary.cloudName)}/image/destroy`,
    { method: "POST", body },
  );
}

export async function saveCourseCover(file) {
  const extension = getImageExtension(file);
  if (!extension || imageTypes.get(file.mimetype) !== extension) {
    throw new CourseCoverValidationError(
      "Muqova JPEG, PNG yoki WebP formatidagi haqiqiy rasm bo‘lishi kerak.",
    );
  }

  const cloudinary = getCloudinaryConfig();
  if (cloudinary) {
    return uploadToCloudinary(file, extension, cloudinary);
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

  if (/^[\da-f-]{36}\.(jpg|png|webp)$/i.test(filename)) {
    try {
      await unlink(resolve(courseCoverDirectory, filename));
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    return;
  }

  const cloudinary = getCloudinaryConfig();
  const publicId =
    cloudinary && extractCloudinaryPublicId(filename, cloudinary.cloudName);
  if (publicId) {
    try {
      await destroyOnCloudinary(publicId, cloudinary);
    } catch (error) {
      console.error("Failed to remove Cloudinary course cover:", error.message);
    }
  }
}
