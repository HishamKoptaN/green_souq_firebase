import { v2 as cloudinary } from 'cloudinary';

export interface CloudinaryPresignedOptions {
  folder: string;
  publicId: string;
  extension: string;
  overwrite?: boolean;
}

export const cloudinaryPresigned = (options: CloudinaryPresignedOptions) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloudinary env vars are not configured');
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const overwrite = options.overwrite ?? true;
  const cleanFolder = options.folder.replace(/^\/+|\/+$/g, '');
  const ext = options.extension.replace(/^\./, '');
  const publicIdWithExtension = `${options.publicId}.${ext}`;
  const folderToSign = `${cleanFolder}/${publicIdWithExtension}`;
  const publicIdToSign = options.publicId;

  const paramsToSign: Record<string, unknown> = {
    folder: folderToSign,
    overwrite: overwrite ? 'true' : 'false',
    public_id: publicIdToSign,
    timestamp,
  };
  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  return {
    provider: 'cloudinary',
    disk: 'cloudinary',
    upload_url: `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
    file_path: folderToSign,
    filePath: folderToSign,
    api_key: apiKey,
    apiKey,
    timestamp,
    signature,
    public_id: publicIdToSign,
    publicId: publicIdToSign,
    folder: folderToSign,
    overwrite,
  };
};
