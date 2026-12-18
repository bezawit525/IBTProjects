export const STORAGE = Symbol('STORAGE');

export interface StorageService {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
  listKeys(): Promise<string[]>;
  urlFor(key: string): string;
}
