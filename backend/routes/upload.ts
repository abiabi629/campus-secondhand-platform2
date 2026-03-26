import { Router, Request, Response, NextFunction } from 'express';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { s3Client, S3_CONFIG } from '../config/s3';
import { UploadRepository } from '../repositories/upload';
import { AppError } from '../middleware/errorHandler';
import { insertUploadSchema } from '../db/schema';
import crypto from 'crypto';

const router = Router();
const uploadRepo = new UploadRepository();

// Generate presigned URL for simple upload
const generatePresignedUrlHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { fileName, fileType, fileSize } = req.body;

    if (!fileName || !fileType || !fileSize) {
      throw new AppError(
        'Missing required fields: fileName, fileType, fileSize',
        400
      );
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(fileType)) {
      throw new AppError(
        'Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.',
        400
      );
    }

    // Validate file size based on subscription tier
    const tier = process.env.SUBSCRIPTION_TIER || 'FREE';
    const tierLimits: Record<string, number> = {
      FREE: 10 * 1024 * 1024, // 10MB
      STARTER: 50 * 1024 * 1024, // 50MB
      PRO: 100 * 1024 * 1024, // 100MB
      BUSINESS: 500 * 1024 * 1024, // 500MB
      ENTERPRISE: 1000 * 1024 * 1024, // 1GB
    };

    const maxSize = tierLimits[tier.toUpperCase()] || tierLimits.FREE;

    if (fileSize > maxSize) {
      const limitText =
        maxSize === Infinity
          ? 'unlimited'
          : `${Math.round(maxSize / (1024 * 1024))}MB`;
      throw new AppError(
        `File size exceeds ${limitText} limit for ${tier} tier`,
        400
      );
    }

    // Generate unique upload ID and S3 key
    const uploadId = crypto.randomUUID();
    const timestamp = Date.now();
    const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
    const documentId = process.env.DOCUMENT_ID || 'development';
    const folderName = process.env.FOLDER_NAME || 'dev';
    const key = `${S3_CONFIG.FOLDER_PREFIX}/${folderName}/${documentId}/${timestamp}-${sanitizedFileName}`;

    let presignedUrl: string;

    if (s3Client) {
      // Create presigned URL for direct upload
      const command = new PutObjectCommand({
        Bucket: S3_CONFIG.BUCKET_NAME,
        Key: key,
        ContentType: fileType,
      });

      presignedUrl = await getSignedUrl(s3Client, command, {
        expiresIn: S3_CONFIG.PRESIGNED_URL_EXPIRY,
      });
    } else {
      // Development mode: return a mock presigned URL
      presignedUrl = `https://mock-s3.amazonaws.com/${key}`;
      console.warn('Running in development mode: returning mock presigned URL');
    }

    // Create upload record with pending status
    await uploadRepo.create({
      fileName,
      fileSize,
      fileType,
      s3Key: key,
      s3Url: presignedUrl,
      uploadId,
      status: 'pending',
    });

    res.json({
      success: true,
      data: {
        uploadId,
        presignedUrl,
        s3Key: key,
        expiresIn: S3_CONFIG.PRESIGNED_URL_EXPIRY,
        maxSize,
        allowedTypes,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Complete upload and save to database
const completeUpload = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    let { uploadId, fileName, fileSize, fileType, s3Key } = req.body;

    // Handle case where uploadId might be an array
    if (Array.isArray(uploadId)) {
      uploadId = uploadId[0];
    }

    if (!uploadId || !fileName || !fileSize || !fileType || !s3Key) {
      throw new AppError('Missing required fields', 400);
    }

    // Generate public S3 URL
    const s3Url = s3Client 
      ? `https://${S3_CONFIG.BUCKET_NAME}.s3.${S3_CONFIG.REGION}.amazonaws.com/${s3Key}`
      : `https://mock-s3.amazonaws.com/${s3Key}`;

    // Update existing upload record
    let upload = await uploadRepo.updateByUploadId(uploadId, {
      status: 'completed',
      s3Url,
    });

    if (!upload) {
      // If upload record doesn't exist, create a new one
      const validated = insertUploadSchema.parse({
        fileName,
        fileSize,
        fileType,
        s3Key,
        s3Url,
        uploadId,
        status: 'completed',
      });
      upload = await uploadRepo.create(validated);
    }

    res.json({
      success: true,
      data: upload,
    });
  } catch (error) {
    next(error);
  }
};

// Handle upload failure
const handleUploadFailure = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    let { uploadId, errorMessage } = req.body;

    // Handle case where uploadId might be an array
    if (Array.isArray(uploadId)) {
      uploadId = uploadId[0];
    }

    if (!uploadId) {
      throw new AppError('Missing uploadId', 400);
    }

    // Update upload status to failed
    const upload = await uploadRepo.updateByUploadId(uploadId, {
      status: 'failed',
    });

    res.json({
      success: true,
      data: upload,
      message: 'Upload failure recorded',
    });
  } catch (error) {
    next(error);
  }
};

// Get upload status
const getUploadStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    let { uploadId } = req.params;

    // Handle case where uploadId might be an array
    if (Array.isArray(uploadId)) {
      uploadId = uploadId[0];
    }

    if (!uploadId) {
      throw new AppError('Missing uploadId', 400);
    }

    const upload = await uploadRepo.findByUploadId(uploadId);

    if (!upload) {
      throw new AppError('Upload not found', 404);
    }

    res.json({
      success: true,
      data: upload,
    });
  } catch (error) {
    next(error);
  }
};

// Routes
router.post('/presigned-url', generatePresignedUrlHandler);
router.post('/complete', completeUpload);
router.post('/fail', handleUploadFailure);
router.get('/status/:uploadId', getUploadStatus);

export default router;
