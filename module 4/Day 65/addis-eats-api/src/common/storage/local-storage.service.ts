import { BadRequestException, Injectable } from '@nestjs/common';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { ConfigService } from '../config.service.js';
import type { StorageService } from './storage.interface.js';

@Injectable()
export class LocalStorageService implements StorageService {
  private readonly root: string;

  constructor(private readonly config: ConfigService) {
    this.root = resolve(this.config.getOrThrow('UPLOAD_DIR'));
  }

  async put(key: string, body: Buffer, _contentType: string): Promise<void> {
    const full = this.resolveSafePath(key);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, body);
  }

  async delete(key: string): Promise<void> {
    const full = this.resolveSafePath(key);
    try {
      await unlink(full);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw err;
      }
    }
  }

  urlFor(key: string): string {
    return `/static/${key.replace(/\\/g, '/')}`;
  }

  private resolveSafePath(key: string): string {
    const full = resolve(this.root, key);
    const rootWithSep = this.root.endsWith(sep)
      ? this.root
      : `${this.root}${sep}`;
    if (!full.startsWith(rootWithSep)) {
      throw new BadRequestException(
        'Invalid storage key: path escape detected',
      );
    }
    return full;
  }
}
