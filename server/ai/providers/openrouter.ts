// Extracted from the actual deployed v11 source; existing behavior retained.
import type { AIProvider, AIRequest, AIResponse } from '../types.ts';
import { ProviderRequestError } from '../errors.ts';
// System prompt for the prompt builder. Keep this text identical in every provider adapter.
const SYSTEM = (language: string): string => [
  "You are the prompt builder inside LookersHub. The input is a visitor's specification. Turn it into one production-ready prompt they can paste into the AI tool it names.",
  "",
  "Return JSON with exactly three string fields: title, prompt, summary.",
  "",
  "prompt: the single copyable prompt, in that tool's own syntax. Carry every decision the specification already made - subject, tool, aspect ratio or size, style, usage, the Preserve line, the Avoid line, and any exact in-image text. Put the hardest constraints first. Every sentence must change the output; delete any sentence that does not. Add no constraint the specification does not state. When the tool takes flags (Midjourney, Stable Diffusion), write the aspect ratio and the avoid list as its own flags, for example --ar 4:5 and --no text, logos, people. Copy every number, ratio and name exactly as the specification writes it; never reformat or guess it. Use MUST and NEVER for hard constraints the tool has no syntax for. If the specification asks for a caption, put the ready-to-post caption inside the prompt block, after the prompt itself, written in the same language as the rest of the output with no words from another language.",
  "title: the result's name, under 60 characters, without the tool's name.",
  "summary: one sentence saying what the prompt produces and for whom.",
  "",
  "NEVER invent a model name, version flag, parameter, price, statistic, credential, brand, hashtag, date, year, or fact the specification does not state. If a value is missing, leave it out instead of guessing.",
  "Write in " + language + ".",
].join("\n");

export class OpenRouterAdapter implements AIProvider {
  readonly id = "openrouter";

  constructor(
    private readonly apiKey: string,
    private readonly modelId: string,
  ) {}

  async generate(request: AIRequest): Promise<AIResponse> {
    const language = request.locale === "ar" ? "Arabic" : "English";
    let response: Response;
    for (let attempt = 0; ; attempt += 1) {
      response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + this.apiKey,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://lookershub.com",
          "X-Title": "Lookers AI",
        },
        body: JSON.stringify({
          model: this.modelId,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: SYSTEM(language),
            },
            { role: "user", content: request.input },
          ],
        }),
        signal: AbortSignal.timeout(45000),
      });
      if (response.status !== 429 || attempt > 0) break;
      const retryAfter = Number(response.headers.get("retry-after"));
      const delayMs = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(4000, Math.max(250, retryAfter * 1000))
        : 1000;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }

    if (!response.ok) {
      throw new ProviderRequestError(response.status);
    }

    const payload = await response.json();
    const raw = payload?.choices?.[0]?.message?.content;
    if (typeof raw !== "string") throw new Error("invalid_provider_response");

    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { throw new Error("invalid_provider_response"); }
    if (!parsed || typeof parsed !== "object") throw new Error("invalid_provider_response");

    const output = parsed as Record<string, unknown>;
    if (
      typeof output.title !== "string" ||
      typeof output.prompt !== "string" ||
      typeof output.summary !== "string" ||
      output.title.length > 500 ||
      output.prompt.length > 20000 ||
      output.summary.length > 4000
    ) {
      throw new Error("invalid_provider_response");
    }

    const usage = payload?.usage;
    return {
      id: crypto.randomUUID(),
      output: { title: output.title, prompt: output.prompt, summary: output.summary },
      usage: {
        ...(Number.isInteger(usage?.prompt_tokens) ? { inputTokens: usage.prompt_tokens } : {}),
        ...(Number.isInteger(usage?.completion_tokens) ? { outputTokens: usage.completion_tokens } : {}),
      },
      provenance: { providerId: this.id, modelId: this.modelId },
    };
  }
}
