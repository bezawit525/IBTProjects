import { Global, Module } from '@nestjs/common';
import { ConfigService } from '../config.service.js';
import { AI_SERVICE } from './ai.interface.js';
import { FakeAiService } from './fake-ai.service.js';
import { OpenAiService } from './openai-ai.service.js';

@Global()
@Module({
  providers: [
    FakeAiService,
    OpenAiService,
    {
      provide: AI_SERVICE,
      inject: [ConfigService, FakeAiService, OpenAiService],
      useFactory: (
        config: ConfigService,
        fake: FakeAiService,
        openai: OpenAiService,
      ) => {
        return config.get('AI_DRIVER') === 'openai' ? openai : fake;
      },
    },
  ],
  exports: [AI_SERVICE, FakeAiService],
})
export class AiModule {}
