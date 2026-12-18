export const AI_SERVICE = Symbol('AI_SERVICE');

export interface CompletionInput {
  system: string;
  user: string;
  maxTokens: number;
  temperature?: number;
}

export interface CompletionResult {
  text: string;
  promptTokens: number;
  completionTokens: number;
}

export interface AiService {
  complete(input: CompletionInput): Promise<CompletionResult>;
  streamDescription?(dishName: string, priceSantim: number): AsyncGenerator<string>;
}
