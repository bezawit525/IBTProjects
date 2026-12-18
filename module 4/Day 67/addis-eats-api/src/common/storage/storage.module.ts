import { Global, Module } from '@nestjs/common';
import { ImagePipelineService } from './image-pipeline.service.js';
import { LocalStorageService } from './local-storage.service.js';
import { STORAGE } from './storage.interface.js';

@Global()
@Module({
  providers: [
    {
      provide: STORAGE,
      useClass: LocalStorageService,
    },
    ImagePipelineService,
  ],
  exports: [STORAGE, ImagePipelineService],
})
export class StorageModule {}
