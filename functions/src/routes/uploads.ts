import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { bucketName, storage } from '../utils/admin';
import { db, now } from '../utils/db';
import { asyncRoute, ok, fail } from '../utils/http';
import { text } from '../utils/format';

const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  pdf: 'application/pdf',
};

const PUBLIC_HOST = 'https://firebasestorage.googleapis.com';

const downloadUrl = (path: string, token: string): string => {
  const emulator = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
  const host = emulator ? `http://${emulator}` : PUBLIC_HOST;
  return `${host}/v0/b/${bucketName()}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
};

/**
 * Public base URL of this API. The Functions emulator adds the project and
 * region to the path, production does not.
 */
const apiBase = (req: any): string => {
  if (process.env.API_BASE_URL) return process.env.API_BASE_URL;
  const config = (() => {
    try {
      return JSON.parse(process.env.FIREBASE_CONFIG ?? '{}');
    } catch {
      return {} as Record<string, string>;
    }
  })();
  const project = config.projectId ?? process.env.GCLOUD_PROJECT ?? '';
  const host = req.get('host');
  if (process.env.FUNCTIONS_EMULATOR) {
    return `http://${host}/${project}/europe-west1/api`;
  }
  return `https://europe-west1-${project}.cloudfunctions.net/api`;
};

export const uploadsRouter = Router();

interface PresignedUpload {
  disk: string;
  upload_url: string;
  file_path: string;
  content_type: string;
  overwrite: boolean;
  public_id: string;
  timestamp: null;
  api_key: null;
  signature: null;
}

/**
 * Creates a short-lived upload slot in Firebase Storage.
 * The client PUTs the raw file to `upload_url`, then stores `file_path`.
 */
export const createPresignedUpload = async (
  req: any,
  folder: string,
): Promise<PresignedUpload | { error: string }> => {
  const extension = text(req.body?.extension ?? 'jpg')
    .toLowerCase()
    .replace(/^\./, '');
  const contentType = CONTENT_TYPES[extension];
  if (!contentType) return { error: 'نوع الملف غير مدعوم' };

  const id = randomUUID();
  const token = randomUUID();
  const path = `${folder}/${req.uid}/${id}.${extension}`;
  await db.collection('uploads').doc(id).set({
    uid: req.uid,
    path,
    contentType,
    token,
    expiresAt: Date.now() + 10 * 60 * 1000,
    createdAt: now(),
  });

  return {
    disk: 's3',
    upload_url: `${apiBase(req)}/user/upload/${id}`,
    file_path: downloadUrl(path, token),
    content_type: contentType,
    overwrite: false,
    public_id: path,
    timestamp: null,
    api_key: null,
    signature: null,
  };
};

uploadsRouter.put(
  '/:id',
  asyncRoute(async (req, res) => {
    const ref = db.collection('uploads').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) return fail(res, 'رابط الرفع غير صالح', 404);

    const upload = snap.data()!;
    if (Number(upload.expiresAt) < Date.now()) {
      await ref.delete();
      return fail(res, 'انتهت صلاحية رابط الرفع', 410);
    }

    const body = req.body;
    if (!Buffer.isBuffer(body) || body.length === 0) {
      return fail(res, 'الملف مطلوب', 422);
    }

    const file = storage().file(String(upload.path));
    await file.save(body, {
      contentType: String(upload.contentType),
      resumable: false,
      metadata: {
        contentType: String(upload.contentType),
        metadata: { firebaseStorageDownloadTokens: String(upload.token) },
      },
    });

    await ref.delete();
    ok(
      res,
      {
        message: 'تم رفع الملف',
        file_path: downloadUrl(String(upload.path), String(upload.token)),
      },
      201,
    );
  }),
);
