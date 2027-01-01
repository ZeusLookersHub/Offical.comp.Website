import { bounded, BoundedError } from '../../../core/agent/bounded.ts';
import type { AgentReasoningRequest } from '../../../core/agent/types.ts';
import type { AIRequest, AIResponse, AIReasoningProvider } from '../types.ts';
import { ProviderError, statusCode } from '../errors.ts';
import { validAIRequest, validOutput, reasoningBody, validReasoningDecision } from '../validation.ts';
import { record } from '../../../core/agent/validation.ts';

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

export class DeepSeekAdapter implements AIReasoningProvider {
  readonly id = 'deepseek';
  #key: string;
  #transport: typeof fetch;
  #timeout: number;
  readonly modelId = 'deepseek-flash';
  constructor(key: string | undefined, options: { transport?: typeof fetch; timeoutMs?: number } = {}) {
    // Supabase's Deno runtime also defines window; a DOM identifies a browser.
    if (typeof document !== 'undefined') throw new ProviderError('provider_unavailable');
    this.#key = key?.trim() || '';
    this.#transport = options.transport || fetch;
    this.#timeout = options.timeoutMs ?? 8000;
    if (!Number.isInteger(this.#timeout) || this.#timeout < 1 || this.#timeout > 45000) throw new ProviderError('invalid_ai_request');
  }
  async #json(system: string, input: string, signal?: AbortSignal): Promise<{ output: unknown; usage?: AIResponse['usage'] }> {
    if (!this.#key) throw new ProviderError('provider_unavailable');
    try {
      return await bounded(async abort => {
        let response: Response;
        try {
          response = await this.#transport('https://api.deepseek.com/chat/completions', {
            method: 'POST', redirect: 'error', headers: { Authorization: 'Bearer ' + this.#key, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: this.modelId, stream: false, thinking: { type: 'disabled' }, temperature: .2,
              max_tokens: 4096, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: input }] }),
            signal: abort,
          });
        } catch { throw new ProviderError('provider_network_failed'); }
        if (!response.ok) throw new ProviderError(statusCode(response.status));
        // Bound both header wait and body consumption; never echo error bodies or credentials.
        const reader = response.body?.getReader();
        if (!reader) throw new ProviderError('invalid_provider_response');
        const cancel = () => { void reader.cancel().catch(() => undefined); };
        abort.addEventListener('abort', cancel, { once: true });
        let size = 0; const chunks: Uint8Array[] = [];
        try {
          while (true) {
            if (abort.aborted) throw new ProviderError('provider_aborted');
            const { done, value } = await reader.read();
            if (done) break;
            size += value.length;
            if (size > 150000) throw new ProviderError('invalid_provider_response');
            chunks.push(value);
          }
        } finally { abort.removeEventListener('abort', cancel); cancel(); }
        const bytes = new Uint8Array(size); let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
        let payload: unknown, output: unknown;
        try {
          const raw = new TextDecoder().decode(bytes);
          if (raw.includes(this.#key)) throw new Error();
          payload = JSON.parse(raw);
          if (!record(payload) || !Array.isArray(payload.choices) || payload.choices.length !== 1) throw new Error();
          const choice = payload.choices[0];
          if (!record(choice) || choice.finish_reason !== 'stop' || !record(choice.message) ||
            choice.message.role !== 'assistant' || typeof choice.message.content !== 'string' || choice.message.tool_calls || choice.message.refusal) throw new Error();
          output = JSON.parse(choice.message.content);
          if (JSON.stringify(output).includes(this.#key)) throw new Error();
        } catch { throw new ProviderError('invalid_provider_response'); }
        let usage: AIResponse['usage'];
        if (record(payload) && payload.usage !== undefined) {
          if (!record(payload.usage)) throw new ProviderError('invalid_provider_response');
          usage = {};
          for (const [raw, normalized] of [['prompt_tokens', 'inputTokens'], ['completion_tokens', 'outputTokens']] as const) {
            const n = payload.usage[raw];
            if (n !== undefined) {
              if (!Number.isSafeInteger(n) || (n as number) < 0) throw new ProviderError('invalid_provider_response');
              usage[normalized] = n as number;
            }
          }
        }
        return { output, usage };
      }, this.#timeout, signal);
    } catch (error) {
      if (error instanceof BoundedError) throw new ProviderError(error.code === 'timeout' ? 'provider_timeout' : 'provider_aborted');
      if (error instanceof ProviderError) throw error;
      throw new ProviderError('provider_network_failed');
    }
  }
  async generate(request: AIRequest): Promise<AIResponse> {
    if (!validAIRequest(request)) throw new ProviderError('invalid_ai_request');
    const result = await this.#json(SYSTEM(request.locale === 'ar' ? 'Arabic' : 'English'), request.input);
    if (!validOutput(result.output)) throw new ProviderError('invalid_provider_response');
    return { id: crypto.randomUUID(), output: result.output, ...(result.usage ? { usage: result.usage } : {}),
      provenance: { providerId: this.id, modelId: this.modelId } };
  }
  async reason(request: AgentReasoningRequest): Promise<unknown> {
    const { signal, body } = reasoningBody(request);
    const result = await this.#json('Return JSON only: {"action":"complete","confidence":0.9} or {"action":"use_tool","toolId":"an offered tool ID","input":{},"confidence":0.9}. Select only offered read tools. Never fabricate facts, patch state or ask for secrets. Do not return provider metadata or extra fields.', JSON.stringify(body), signal);
    if (!validReasoningDecision(result.output, body)) throw new ProviderError('invalid_provider_response');
    return structuredClone(result.output);
  }
}
