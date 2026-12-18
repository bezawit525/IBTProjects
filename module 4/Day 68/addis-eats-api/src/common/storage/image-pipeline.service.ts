import {
  Inject,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { fileTypeFromBuffer } from 'file-type';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { STORAGE, type StorageService } from './storage.interface.js';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export interface StoredImageResult {
  imageKey: string;
  thumbKey: string;
  imageOriginalName: string;
  imageMimeType: string;
  imageDetectedExt: string;
  imageSize: number;
  imageUrl: string;
  thumbUrl: string;
}

@Injectable()
export class ImagePipelineService {
  constructor(@Inject(STORAGE) private readonly storage: StorageService) {}

  async processAndStore(
    folder: 'restaurants' | 'dishes',
    file: Express.Multer.File,
    persist: (keys: {
      imageKey: string;
      thumbKey: string;
      imageOriginalName: string;
      imageMimeType: string;
      imageDetectedExt: string;
      imageSize: number;
    }) => Promise<{ previousImageKey?: string; previousThumbKey?: string }>,
  ): Promise<StoredImageResult> {
    const detected = await fileTypeFromBuffer(file.buffer);
    if (!detected || !ALLOWED_MIME_TYPES.has(detected.mime)) {
      throw new UnprocessableEntityException(
        'Only JPEG, PNG and WebP images are accepted',
      );
    }

    let full: Buffer;
    let thumb: Buffer;
    try {
      [full, thumb] = await Promise.all([
        sharp(file.buffer)
          .rotate()
          .resize(1200, 800, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer(),
        sharp(file.buffer)
          .rotate()
          .resize(320, 240, { fit: 'cover' })
          .webp({ quality: 70 })
          .toBuffer(),
      ]);
    } catch {
      throw new UnprocessableEntityException(
        'Corrupt or unreadable image file',
      );
    }

    // UUID filename with extension derived from detected content/pipeline, never originalname
    const baseId = randomUUID();
    const imageKey = `${folder}/${baseId}-${detected.ext}.webp`;
    const thumbKey = `${folder}/${baseId}-${detected.ext}-thumb.webp`;

    await Promise.all([
      this.storage.put(imageKey, full, 'image/webp'),
      this.storage.put(thumbKey, thumb, 'image/webp'),
    ]);

    try {
      const { previousImageKey, previousThumbKey } = await persist({
        imageKey,
        thumbKey,
        imageOriginalName: file.originalname,
        imageMimeType: detected.mime,
        imageDetectedExt: detected.ext,
        imageSize: full.length,
      });

      const oldKeys = [previousImageKey, previousThumbKey].filter(
        (k): k is string => Boolean(k),
      );
      if (oldKeys.length > 0) {
        await Promise.allSettled(oldKeys.map((k) => this.storage.delete(k)));
      }
    } catch (error) {
      await Promise.allSettled([
        this.storage.delete(imageKey),
        this.storage.delete(thumbKey),
      ]);
      throw error;
    }

    return {
      imageKey,
      thumbKey,
      imageOriginalName: file.originalname,
      imageMimeType: detected.mime,
      imageDetectedExt: detected.ext,
      imageSize: full.length,
      imageUrl: this.storage.urlFor(imageKey),
      thumbUrl: this.storage.urlFor(thumbKey),
    };
  }
}
