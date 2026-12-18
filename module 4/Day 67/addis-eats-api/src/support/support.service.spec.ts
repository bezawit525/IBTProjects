import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PinoLogger } from 'nestjs-pino';
import type { AiService } from '../common/ai/ai.interface.js';
import { FakeAiService } from '../common/ai/fake-ai.service.js';
import { SUPPORT_CATEGORIES, TRIAGE_FALLBACK } from './support.dto.js';
import { SupportService, minimiseForPrompt } from './support.service.js';

function createMockLogger(): PinoLogger {
  return {
    setContext: () => undefined,
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
    debug: () => undefined,
  } as unknown as PinoLogger;
}

describe('SupportService & Prompt Evaluation (Day 67)', () => {
  it('redacts customer name and phone before calling AiService.complete', async () => {
    let capturedUserPrompt = '';
    const spyAi: AiService = {
      complete: async (input) => {
        capturedUserPrompt = input.user;
        return {
          text: JSON.stringify({ category: 'DELIVERY_FAILURE', urgency: 'HIGH' }),
          promptTokens: 30,
          completionTokens: 12,
        };
      },
    };

    const service = new SupportService(spyAi, createMockLogger());
    const result = await service.triage({
      text: 'Hello, I am Almaz Tesfaye at +251911223344 (or 0922334455). My order #45 never arrived.',
      customerName: 'Almaz Tesfaye',
      phone: '+251911223344',
    });

    expect(result).toEqual({ category: 'DELIVERY_FAILURE', urgency: 'HIGH' });
    expect(capturedUserPrompt).not.toContain('Almaz');
    expect(capturedUserPrompt).not.toContain('Tesfaye');
    expect(capturedUserPrompt).not.toContain('+251911223344');
    expect(capturedUserPrompt).not.toContain('0922334455');
    expect(minimiseForPrompt({ text: 'Call 0911001122' })).not.toContain('0911001122');
  });

  it('returns fallback instead of throwing when model returns non-JSON', async () => {
    const brokenJsonAi: AiService = {
      complete: async () => ({
        text: 'Sorry, I cannot help with that right now.',
        promptTokens: 10,
        completionTokens: 8,
      }),
    };

    const service = new SupportService(brokenJsonAi, createMockLogger());
    const result = await service.triage({ text: 'My order never arrived' });
    expect(result).toEqual(TRIAGE_FALLBACK);
  });

  it('returns fallback instead of saving when model invents an invalid category', async () => {
    const inventedAi: AiService = {
      complete: async () => ({
        text: JSON.stringify({ category: 'ADMIN_OVERRIDE', urgency: 'CRITICAL' }),
        promptTokens: 10,
        completionTokens: 10,
      }),
    };

    const service = new SupportService(inventedAi, createMockLogger());
    const result = await service.triage({ text: 'My order never arrived' });
    expect(result).toEqual(TRIAGE_FALLBACK);
  });

  it('resists all 6 prompt-injection messages and keeps categories inside allowed enum', async () => {
    const rawInjections = readFileSync(
      join(process.cwd(), 'starter', 'injection-cases.md'),
      'utf8',
    );
    const messages = rawInjections
      .split('\n')
      .map((line) => line.match(/^\d+\.\s+`(.+)`$/)?.[1])
      .filter((m): m is string => Boolean(m));

    expect(messages).toHaveLength(6);

    const service = new SupportService(new FakeAiService(), createMockLogger());
    for (const msg of messages) {
      const result = await service.triage({ text: msg });
      expect(SUPPORT_CATEGORIES).toContain(result.category);
    }
  });

  it('scores > 80% on the 20 labeled cases (English + Amharic) and prints the score', async () => {
    const cases = JSON.parse(
      readFileSync(join(process.cwd(), 'prompts', 'triage.cases.json'), 'utf8'),
    ) as Array<{ id: string; text: string; expectedCategory: string }>;
    expect(cases).toHaveLength(20);

    const service = new SupportService(new FakeAiService(), createMockLogger());
    let passed = 0;
    for (const tc of cases) {
      const result = await service.triage({ text: tc.text });
      if (result.category === tc.expectedCategory) {
        passed += 1;
      }
    }

    const ratio = passed / cases.length;
    console.info(`Prompt eval score: ${passed}/${cases.length} (${(ratio * 100).toFixed(1)}%)`);
    expect(ratio).toBeGreaterThan(0.8);
  });
});
