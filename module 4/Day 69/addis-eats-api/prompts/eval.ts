import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FakeAiService } from '../src/common/ai/fake-ai.service.js';
import { TriageResultDto } from '../src/support/support.dto.js';

interface TriageCase {
  id: string;
  text: string;
  expectedCategory: string;
  language: string;
}

export async function runPromptEval(): Promise<{
  passed: number;
  total: number;
  accuracy: number;
  failures: Array<{ id: string; expected: string; got: string }>;
}> {
  const system = readFileSync(
    join(process.cwd(), 'prompts', 'triage.system.md'),
    'utf8',
  );
  const cases = JSON.parse(
    readFileSync(join(process.cwd(), 'prompts', 'triage.cases.json'), 'utf8'),
  ) as TriageCase[];

  const ai = new FakeAiService();
  let passed = 0;
  const failures: Array<{ id: string; expected: string; got: string }> = [];

  for (const item of cases) {
    const res = await ai.complete({
      system,
      user: `<customer_message>\n${item.text}\n</customer_message>`,
      maxTokens: 80,
      temperature: 0,
    });
    const dto = plainToInstance(TriageResultDto, JSON.parse(res.text));
    const errors = await validate(dto);
    const got = errors.length === 0 ? dto.category : 'INVALID';
    if (got === item.expectedCategory) {
      passed += 1;
    } else {
      failures.push({ id: item.id, expected: item.expectedCategory, got });
    }
  }

  const accuracy = cases.length === 0 ? 0 : (passed / cases.length) * 100;
  return { passed, total: cases.length, accuracy, failures };
}

if (
  typeof require !== 'undefined' &&
  typeof module !== 'undefined' &&
  require.main === module
) {
  void runPromptEval().then((report) => {
    console.log(
      `Prompt eval score: ${report.passed}/${report.total} (${report.accuracy.toFixed(1)}%)`,
    );
    if (report.failures.length > 0) {
      console.log('Failures:', report.failures);
    }
    if (report.accuracy <= 80) {
      process.exitCode = 1;
    }
  });
}
