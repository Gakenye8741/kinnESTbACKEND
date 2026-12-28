// media.ts  (photo + video storage: Cloudinary)
import { v2 as cloudinary } from "cloudinary";
import multer from "multer";
import crypto from "crypto";

/* =========================================================
   LIMITS
   - single photo (legacy): JPG/PNG/WEBP, 5 MB, one file
   - gallery: up to 10 files, photos (JPG/PNG/WEBP) + videos (MP4/MOV/WEBM)
   ========================================================= */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_GALLERY_FILES = 10;

const ALLOWED_IMAGES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_VIDEOS = ["video/mp4", "video/quicktime", "video/webm"];
const ALLOWED = [...ALLOWED_IMAGES, ...ALLOWED_VIDEOS];
const UPLOAD_TIMEOUT_MS = 30_000;

/* ---------- existing single-photo upload (unchanged) ---------- */
export const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 0 },
  fileFilter: (_req, file, cb) =>
    ALLOWED_IMAGES.includes(file.mimetype) ? cb(null, true) : cb(new Error("Only JPG, PNG or WEBP photos")),
}).single("photo");

/* ---------- new: gallery upload (many photos + videos) ---------- */
export const galleryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_VIDEO_BYTES, files: MAX_GALLERY_FILES, fields: 10 },
  fileFilter: (_req, file, cb) =>
    ALLOWED.includes(file.mimetype) ? cb(null, true) : cb(new Error("Only JPG, PNG, WEBP, MP4, MOV or WEBM")),
}).array("media", MAX_GALLERY_FILES);

/** Checks the file's first bytes, because the declared type can be faked. */
export const isRealImage = (b: Buffer) =>
  b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ||
  b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ||
  (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP");

/** Checks video magic bytes for MP4/MOV (ftyp) and WEBM (EBML). */
export const isRealVideo = (b: Buffer) =>
  b.subarray(4, 8).toString("ascii") === "ftyp" ||
  (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3);

const configure = () => {
  const {
    CLOUDINARY_CLOUD_NAME: cloud_name,
    CLOUDINARY_API_KEY: api_key,
    CLOUDINARY_API_SECRET: api_secret,
  } = process.env;
  if (!cloud_name || !api_key || !api_secret) throw new Error("Cloudinary is not set up");
  cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
};

const folderOf = (memberId: string) => `cousins/${memberId}`;

/** True only for photos this member uploaded through the app. */
export const isMyUpload = (url: string, memberId: string) =>
  url.startsWith(`https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/`) &&
  url.includes(`/${folderOf(memberId)}/`);

/** Same check but for videos. */
export const isMyVideoUpload = (url: string, memberId: string) =>
  url.startsWith(`https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/video/upload/`) &&
  url.includes(`/${folderOf(memberId)}/`);

/** Resizing on upload also drops hidden data such as GPS location. */
export const storeImage = (buffer: Buffer, memberId: string): Promise<string> => {
  configure();
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };

    const timer = setTimeout(
      () => done(() => reject(new Error("Photo upload timed out"))),
      UPLOAD_TIMEOUT_MS
    );

    const stream = cloudinary.uploader.upload_stream(
      {
        folder: folderOf(memberId),
        public_id: crypto.randomUUID(),
        resource_type: "image",
        timeout: UPLOAD_TIMEOUT_MS,
        transformation: [{ width: 1600, height: 1600, crop: "limit", quality: "auto" }],
      },
      (err, result) => {
        if (result?.secure_url) done(() => resolve(result.secure_url));
        else done(() => reject(err ?? new Error("Upload failed")));
      }
    );

    stream.on("error", (err) => done(() => reject(err)));
    stream.end(buffer);
  });
};

/** Same as storeImage but for video. */
export const storeVideo = (buffer: Buffer, memberId: string): Promise<string> => {
  configure();
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };

    const timer = setTimeout(
      () => done(() => reject(new Error("Video upload timed out"))),
      UPLOAD_TIMEOUT_MS
    );

    const stream = cloudinary.uploader.upload_stream(
      {
        folder: folderOf(memberId),
        public_id: crypto.randomUUID(),
        resource_type: "video",
        timeout: UPLOAD_TIMEOUT_MS,
        // cap length and bitrate so a 50 MB file doesn't become huge
        transformation: [{ width: 1280, height: 1280, crop: "limit", quality: "auto" }],
      },
      (err, result) => {
        if (result?.secure_url) done(() => resolve(result.secure_url));
        else done(() => reject(err ?? new Error("Upload failed")));
      }
    );

    stream.on("error", (err) => done(() => reject(err)));
    stream.end(buffer);
  });
};

/** Smart store: uses image or video pipeline based on the buffer's magic bytes. */
export const storeMedia = (buffer: Buffer, memberId: string): Promise<string> =>
  isRealVideo(buffer) ? storeVideo(buffer, memberId) : storeImage(buffer, memberId);

/** Smaller version for low-data mode. */
export const smallImage = (url: string) =>
  url.replace("/image/upload/", "/image/upload/w_600,c_limit,q_auto:low/");

/** Smaller video version for low-data mode. */
export const smallVideo = (url: string) =>
  url.replace("/video/upload/", "/video/upload/w_480,c_limit,q_auto:low/");