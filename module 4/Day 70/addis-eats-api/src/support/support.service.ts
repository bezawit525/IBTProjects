import { Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PinoLogger } from 'nestjs-pino';
import type { AuthUser } from '../common/decorators/current-user.decorator.js';
import { AI_SERVICE, type AiService } from '../common/ai/ai.interface.js';
import {
  NOTIFICATIONS_QUEUE,
  type NotificationsQueuePort,
} from '../queue/queue.interface.js';
import {
  CreateSupportMessageDto,
  TRIAGE_FALLBACK,
  TriageResultDto,
  type SupportCategory,
  type UrgencyLevel,
} from './support.dto.js';

export type TriageStatus = 'PENDING' | 'COMPLETED';

export interface SupportMessageRecord {
  id: number;
  customerId: number;
  orderId: number | null;
  text: string;
  category: SupportCategory | null;
  urgency: UrgencyLevel | null;
  triageStatus: TriageStatus;
  createdAt: string;
  classifiedAt: string | null;
}

const ETHIOPIAN_PHONE_RE = /(?:\+?251[-\s]?|0)(?:9|7)\d(?:[-\s]?\d){7}|011[-\s]?\d{7}/g;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function minimiseForPrompt(input: {
  text: string;
  customerName?: string;
  phone?: string;
}): string {
  let clean = input.text;

  if (input.customerName && input.customerName.trim().length > 0) {
    const trimmed = input.customerName.trim();
    clean = clean.replace(new RegExp(escapeRegex(trimmed), 'gi'), '[CUSTOMER]');
    for (const part of trimmed.split(/\s+/)) {
      if (part.length >= 3) {
        clean = clean.replace(new RegExp(`\\b${escapeRegex(part)}\\b`, 'gi'), '[CUSTOMER]');
      }
    }
  }

  if (input.phone && input.phone.trim().length > 0) {
    clean = clean.replace(new RegExp(escapeRegex(input.phone.trim()), 'g'), '[PHONE]');
  }

  clean = clean.replace(ETHIOPIAN_PHONE_RE, '[PHONE]').replace(EMAIL_RE, '[EMAIL]');
  return `<customer_message>\n${clean.slice(0, 1500)}\n</customer_message>`;
}

@Injectable()
export class SupportService {
  private readonly systemPrompt: string;
  private readonly messages = new Map<number, SupportMessageRecord>();
  private readonly pendingPromptInputs = new Map<
    number,
    { text: string; customerName?: string; phone?: string }
  >();
  private nextId = 1;

  constructor(
    @Inject(AI_SERVICE) private readonly ai: AiService,
    private readonly logger: PinoLogger,
    @Optional() private readonly events?: EventEmitter2,
    @Optional()
    @Inject(NOTIFICATIONS_QUEUE)
    private readonly queue?: NotificationsQueuePort,
  ) {
    this.logger.setContext(SupportService.name);
    this.systemPrompt = readFileSync(
      join(process.cwd(), 'prompts', 'triage.system.md'),
      'utf8',
    );
  }

  create(user: AuthUser, dto: CreateSupportMessageDto): SupportMessageRecord {
    const id = this.nextId++;
    const record: SupportMessageRecord = {
      id,
      customerId: user.id,
      orderId: dto.orderId ?? null,
      text: dto.text,
      category: null,
      urgency: null,
      triageStatus: 'PENDING',
      createdAt: new Date().toISOString(),
      classifiedAt: null,
    };
    this.messages.set(id, record);

    this.pendingPromptInputs.set(id, {
      text: dto.text,
      customerName: dto.customerName,
      phone: dto.phone,
    });

    // Run classification via background notifications queue off the request path (ID only).
    if (this.queue) {
      void this.queue.add(
        'triage-support-message',
        { messageId: id },
        { jobId: `triage:${id}` },
      );
    } else {
      setImmediate(() => {
        void this.classifyStoredMessage(id);
      });
    }

    return { ...record };
  }

  findOneForUser(id: number, user: AuthUser): SupportMessageRecord {
    const record = this.messages.get(id);
    if (!record) {
      throw new NotFoundException(`Support message ${id} not found`);
    }
    if (!user.roles.includes('staff') && record.customerId !== user.id) {
      throw new NotFoundException(`Support message ${id} not found`);
    }
    return { ...record };
  }

  async classifyStoredMessage(
    id: number,
    promptInput?: { text: string; customerName?: string; phone?: string },
  ): Promise<SupportMessageRecord | null> {
    const record = this.messages.get(id);
    if (!record) return null;

    const storedInput = this.pendingPromptInputs.get(id);
    this.pendingPromptInputs.delete(id);

    const result = await this.triage(
      promptInput ?? storedInput ?? { text: record.text },
    );
    record.category = result.category;
    record.urgency = result.urgency;
    record.triageStatus = 'COMPLETED';
    record.classifiedAt = new Date().toISOString();

    this.events?.emit('support.triaged', {
      id: record.id,
      category: record.category,
      urgency: record.urgency,
    });
    return { ...record };
  }

  async triage(input: {
    text: string;
    customerName?: string;
    phone?: string;
  }): Promise<{ category: SupportCategory; urgency: UrgencyLevel }> {
    try {
      const userPrompt = minimiseForPrompt(input);
      const result = await this.ai.complete({
        system: this.systemPrompt,
        user: userPrompt,
        maxTokens: 80,
        temperature: 0,
      });

      const parsed: unknown = JSON.parse(result.text);
      const dto = plainToInstance(TriageResultDto, parsed);
      const errors = await validate(dto);
      if (errors.length > 0) {
        this.logger.warn(
          { errorCount: errors.length },
          'AI triage failed DTO validation; returning fallback',
        );
        return { ...TRIAGE_FALLBACK };
      }

      return { category: dto.category, urgency: dto.urgency };
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        'AI triage failed; returning fallback',
      );
      return { ...TRIAGE_FALLBACK };
    }
  }
}
