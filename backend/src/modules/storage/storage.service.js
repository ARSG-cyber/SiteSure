import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { env } from '../../config/env.js';
import { AppError } from '../../common/errors/AppError.js';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

export const uploadImageMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.storage.maxFileSizeMb * 1024 * 1024,
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
      cb(AppError.badRequest('Only JPG, JPEG, PNG, and WEBP image files are supported'));
      return;
    }
    cb(null, true);
  },
});

let s3Client = null;
function getS3Client() {
  if (!s3Client) {
    s3Client = new S3Client({
      region: env.storage.s3Region,
      endpoint: env.storage.s3Endpoint,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.storage.s3AccessKey,
        secretAccessKey: env.storage.s3SecretKey,
      },
    });
  }
  return s3Client;
}

export const storageService = {
  async uploadEvidenceFile(file, folder = 'evidence') {
    if (!file || !file.buffer) {
      throw AppError.badRequest('No file provided');
    }

    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
      throw AppError.badRequest('Only JPG, JPEG, PNG, and WEBP image files are supported');
    }

    const maxBytes = env.storage.maxFileSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      throw AppError.badRequest(`File exceeds maximum size of ${env.storage.maxFileSizeMb}MB`);
    }

    const uniqueName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    const storageKey = `${folder}/${uniqueName}`;

    if (env.storage.provider === 's3') {
      const client = getS3Client();
      await client.send(
        new PutObjectCommand({
          Bucket: env.storage.s3Bucket,
          Key: storageKey,
          Body: file.buffer,
          ContentType: file.mimetype,
        })
      );
      const baseEndpoint = env.storage.s3Endpoint.replace(/\/$/, '');
      return {
        storageKey,
        fileUrl: `${baseEndpoint}/${env.storage.s3Bucket}/${storageKey}`,
        fileName: file.originalname,
        mimeType: file.mimetype,
        fileSizeBytes: file.size,
      };
    }

    const targetDir = path.join(env.storage.localUploadDir, folder);
    fs.mkdirSync(targetDir, { recursive: true });
    const fullPath = path.join(targetDir, uniqueName);
    fs.writeFileSync(fullPath, file.buffer);

    return {
      storageKey,
      fileUrl: `/uploads/${storageKey}`,
      fileName: file.originalname,
      mimeType: file.mimetype,
      fileSizeBytes: file.size,
    };
  },
};
