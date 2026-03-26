import { S3Client } from '@aws-sdk/client-s3';

let s3Client: S3Client | null = null;

if (
  process.env.AWS_REGION &&
  process.env.AWS_ACCESS_KEY_ID &&
  process.env.AWS_SECRET_ACCESS_KEY
) {
  s3Client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  });
} else {
  console.warn('AWS credentials not configured. Running without S3 support.');
  s3Client = null;
}

export { s3Client };

export const S3_CONFIG = {
  BUCKET_NAME: process.env.BUCKET_NAME || 'development-bucket',
  REGION: process.env.AWS_REGION || 'us-east-1',
  FOLDER_PREFIX: 'user-content',
  PRESIGNED_URL_EXPIRY: 3600, // 1 hour in seconds
} as const;
