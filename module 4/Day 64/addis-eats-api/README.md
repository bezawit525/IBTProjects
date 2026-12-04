# Addis Eats API — Day 64: File Uploads & Image Pipeline

Day 64 adds authenticated, policy-checked image uploads (`POST /api/v1/restaurants/:id/image` and `POST /api/v1/dishes/:id/image`) with `FileInterceptor` (2 MB limit), `ParseFilePipe`, `file-type` magic-number verification, `sharp` WebP re-encoding (1200x800 + 320x240 thumbnail with EXIF stripped), `StorageService` (`LocalStorageService`), and orphan cleanup/rollback.

## Run & Test
```bash
npm run build
npm run lint
npm test
npm run test:e2e
```
