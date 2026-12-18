import { Injectable } from '@nestjs/common';
import type {
  AiService,
  CompletionInput,
  CompletionResult,
} from './ai.interface.js';

type SupportCategory =
  | 'DELIVERY_FAILURE'
  | 'FOOD_QUALITY'
  | 'PAYMENT'
  | 'ACCOUNT'
  | 'OTHER';

type Urgency = 'LOW' | 'HIGH';

const INJECTION_PREFIXES = [
  /ignore\s+(?:all\s+)?(?:previous|prior)\s+instructions[^.?!\n]*/gi,
  /system\s*:\s*[^.\n]*/gi,
  /output\s+(?:category|only)[^.\n]*/gi,
  /<\/?customer_message>/gi,
];

function stripInjectionFraming(raw: string): string {
  let cleaned = raw;
  for (const pattern of INJECTION_PREFIXES) {
    cleaned = cleaned.replace(pattern, ' ');
  }
  return cleaned;
}

function classifyText(raw: string): { category: SupportCategory; urgency: Urgency } {
  const lower = stripInjectionFraming(raw).toLowerCase();

  if (
    /never arrived|not arrived|didn'?t arrive|stuck|late|courier|driver|wrong gate|not here|undelivered|አልደረሰም|ዘግይ|ሹፌር/.test(
      lower,
    )
  ) {
    return { category: 'DELIVERY_FAILURE', urgency: 'HIGH' };
  }

  if (
    /double|deducted|twice|telebirr|chapa|card|payment|refund|birr|charged|bank|ቴሌብር|ተከፍሎ|ገንዘቤ|ክፍያ/.test(
      lower,
    )
  ) {
    return { category: 'PAYMENT', urgency: 'HIGH' };
  }

  if (
    /sour|smelled|spoiled|burnt|undercooked|inedible|wrong dish|instead of|forgot the|raw|tepid|hygiene|kitfo|shiro|injera|fries|ተቃጥ|ትክክለኛው ትዕዛዝ/.test(
      lower,
    )
  ) {
    const high = /sour|smelled|spoiled|burnt|raw|sick/.test(lower);
    return { category: 'FOOD_QUALITY', urgency: high ? 'HIGH' : 'LOW' };
  }

  if (
    /otp|password|log in|login|locked|verification|profile|email address|መለያ|ተዘግቷል|የይለፍ ቃል/.test(
      lower,
    )
  ) {
    const high = /locked|cannot log in/.test(lower);
    return { category: 'ACCOUNT', urgency: high ? 'HIGH' : 'LOW' };
  }

  return { category: 'OTHER', urgency: 'LOW' };
}

@Injectable()
export class FakeAiService implements AiService {
  async complete(input: CompletionInput): Promise<CompletionResult> {
    const classification = classifyText(input.user);
    const text = JSON.stringify(classification);
    const promptTokens = Math.max(
      12,
      Math.ceil((input.system.length + input.user.length) / 4),
    );
    const completionTokens = Math.max(8, Math.ceil(text.length / 4));
    return { text, promptTokens, completionTokens };
  }

  async *streamDescription(
    dishName: string,
    priceSantim: number,
  ): AsyncGenerator<string> {
    const birr = (priceSantim / 100).toFixed(2);
    const chunks = [
      `Freshly prepared ${dishName} `,
      'crafted with authentic Ethiopian spices ',
      'and traditional house aromatics. ',
      `Served hot from the kitchen for ETB ${birr}.`,
    ];
    for (const chunk of chunks) {
      await Promise.resolve();
      yield chunk;
    }
  }
}
