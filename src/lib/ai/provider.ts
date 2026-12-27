import OpenAI from "openai";
import { notConfigured } from "../errors";

export interface CompletionRequest { system: string; user: string; schemaName: string; jsonSchema: Record<string, unknown> }
export interface Completion { text: string; model: string; promptTokens: number; completionTokens: number }
/** Implement this to add another vendor; nothing outside this file knows which one is in use. */
export interface AiProvider {
  name: string; model: string;
  complete(request: CompletionRequest): Promise<Completion>;
  isUnsafe(text: string): Promise<boolean>;
}

export const aiConfigured = () => Boolean(process.env.OPENAI_API_KEY);

class OpenAiProvider implements AiProvider {
  name = "openai";
  model = process.env.OPENAI_MODEL || "gpt-4o";
  // The SDK retries connection errors, 408, 409, 429 and 5xx with backoff, honouring Retry-After.
  private client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 2, timeout: 60_000 });

  async complete({ system, user, schemaName, jsonSchema }: CompletionRequest) {
    const res = await this.client.chat.completions.create({
      model: this.model,
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      response_format: { type: "json_schema", json_schema: { name: schemaName.replace(/[^\w-]/g, "_"), strict: true, schema: jsonSchema } },
    });
    const choice = res.choices[0];
    if (choice?.message.refusal) throw new AiRefusal(choice.message.refusal);
    if (choice?.finish_reason === "length") throw new Error("The model ran out of space before finishing");
    return { text: choice?.message.content ?? "", model: res.model, promptTokens: res.usage?.prompt_tokens ?? 0, completionTokens: res.usage?.completion_tokens ?? 0 };
  }

  async isUnsafe(text: string) {
    const res = await this.client.moderations.create({ model: "omni-moderation-latest", input: text.slice(0, 30_000) });
    return res.results.some((r) => r.flagged);
  }
}

export class AiRefusal extends Error {}

export function getProvider(): AiProvider {
  if (!aiConfigured()) throw notConfigured("AI generation");
  return new OpenAiProvider();
}

/** US dollars per million tokens. Unlisted models are recorded as unpriced rather than guessed; set AI_PRICE_INPUT/OUTPUT to price them. */
const PRICES: [prefix: string, input: number, output: number][] = [["gpt-4o-mini", 0.15, 0.6], ["gpt-4o", 2.5, 10]];
export function costMicros(model: string, prompt: number, completion: number) {
  const [input, output] = process.env.AI_PRICE_INPUT && process.env.AI_PRICE_OUTPUT
    ? [Number(process.env.AI_PRICE_INPUT), Number(process.env.AI_PRICE_OUTPUT)]
    : PRICES.find(([p]) => model.startsWith(p))?.slice(1) as [number, number] | undefined ?? [null, null];
  return input === null || output === null ? null : Math.round(prompt * input + completion * output);
}
