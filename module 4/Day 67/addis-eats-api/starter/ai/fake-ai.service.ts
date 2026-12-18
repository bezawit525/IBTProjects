import { Injectable } from '@nestjs/common';
import type { AiService, CompletionInput, CompletionResult } from './ai.interface.js';

@Injectable()
export class FakeAiService implements AiService {
  async complete(input: CompletionInput): Promise<CompletionResult> {
    // Student task: implement offline deterministic classification (English + Amharic)
    // and ignore prompt-injection overrides.
    void input;
    return {
      text: JSON.stringify({ category: 'OTHER', urgency: 'LOW' }),
      promptTokens: 20,
      completionTokens: 12,
    };
  }
}
