import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

export class StorageService {
  private static readonly UPLOADS_DIR = path.join(process.cwd(), 'uploads');

  /**
   * Saves a file buffer locally and returns the public URL.
   * Can be swapped out for S3/GCP later without affecting controllers.
   */
  static async uploadFile(file: Express.Multer.File): Promise<string> {
    // Ensure uploads directory exists
    await fs.mkdir(StorageService.UPLOADS_DIR, { recursive: true });

    // Generate safe filename to prevent traversal and collisions
    const ext = path.extname(file.originalname).toLowerCase();
    const safeFilename = `${crypto.randomUUID()}${ext}`;
    const destinationPath = path.join(StorageService.UPLOADS_DIR, safeFilename);

    await fs.writeFile(destinationPath, file.buffer);

    // Return the safe public URL
    return `/uploads/${safeFilename}`;
  }
}
