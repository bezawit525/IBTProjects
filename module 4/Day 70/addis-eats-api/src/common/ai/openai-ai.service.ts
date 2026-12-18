import { Injectable, OnModuleInit } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import OpenAI from 'openai';
import { ConfigService } from '../config.service.js';
import type {
  AiService,
  CompletionInput,
  CompletionResult,
} from './ai.interface.js';

@Injectable()
export class OpenAiService implements AiService, OnModuleInit {
  private client!: OpenAI;
  private model!: string;

  constructor(
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(OpenAiService.name);
  }

  onModuleInit(): void {
    if (this.config.get('AI_DRIVER') !== 'openai') {
      return;
    }
    const apiKey = this.config.get('OPENAI_API_KEY');
    if (!apiKey) {
      throw new Error(
        'OPENAI_API_KEY is required when AI_DRIVER is set to openai',
      );
    }
    this.model = this.config.get('OPENAI_MODEL') ?? 'gpt-4o-mini';
    this.client = new OpenAI({
      apiKey,
      timeout: 10_000,
      maxRetries: 2,
    });
  }

  async complete(input: CompletionInput): Promise<CompletionResult> {
    const startedAt = Date.now();
    const res = await this.client.chat.completions.create({
      model: this.model,
      temperature: input.temperature ?? 0,
      max_tokens: input.maxTokens,
      messages: [
        { role: 'system', content: input.system },
        { role: 'user', content: input.user },
      ],
    });

    const inTok = res.usage?.prompt_tokens ?? 0;
    const outTok = res.usage?.completion_tokens ?? 0;
    const ms = Date.now() - startedAt;

    // Never log customer text or raw completion content.
    this.logger.info({ ms, inTok, outTok, model: this.model }, 'ai.complete');

    return {
      text: res.choices[0]?.message?.content ?? '',
      promptTokens: inTok,
      completionTokens: outTok,
    };
  }

  async *streamDescription(
    dishName: string,
    priceSantim: number,
  ): AsyncGenerator<string> {
    const birr = (priceSantim / 100).toFixed(2);
    const stream = await this.client.chat.completions.create({
      model: this.model,
      temperature: 0.4,
      max_tokens: 120,
      stream: true,
      messages: [
        {
          role: 'system',
          content:
            'Write one appetizing 2-sentence Ethiopian restaurant menu description without health claims.',
        },
        {
          role: 'user',
          content: `Dish: ${dishName}, Price: ETB ${birr}`,
        },
      ],
    });

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) {
        yield delta;
      }
    }
  }
}
