import { BadRequestException, Injectable } from '@nestjs/common';
import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import { ConfigService } from '../config.service.js';
import type { StorageService } from './storage.interface.js';

@Injectable()
export class LocalStorageService implements StorageService {
  private readonly root: string;

  constructor(private readonly config: ConfigService) {
    this.root = resolve(this.config.get('UPLOAD_DIR') ?? './uploads');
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

  async listKeys(): Promise<string[]> {
    const keys: string[] = [];
    const walk = async (dir: string): Promise<void> => {
      let entries;
      try {
        entries = await readdir(dir, { withFileTypes: true });
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
          return;
        }
        throw err;
      }
      for (const entry of entries) {
        const full = resolve(dir, entry.name);
        if (entry.isDirectory()) {
          await walk(full);
        } else if (entry.isFile()) {
          keys.push(relative(this.root, full).replace(/\\/g, '/'));
        }
      }
    };
    await walk(this.root);
    return keys;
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
