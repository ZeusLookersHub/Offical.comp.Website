import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type Locale = "en" | "ar";

export interface AIRequest {
  input: string;
  locale: Locale;
}

export interface AIResponse {
  id: string;
  output: {
    title: string;
    prompt: string;
    summary: string;
  };
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
  };
  provenance: {
    providerId: string;
    modelId: string;
  };
}

export interface AIProvider {
  readonly id: string;
  generate(request: AIRequest): Promise<AIResponse>;
}

class ProviderRegistry {
  private readonly providers = new Map<string, AIProvider>();

  register(provider: AIProvider): void {
    if (this.providers.has(provider.id)) throw new Error("duplicate_provider");
    this.providers.set(provider.id, provider);
  }

  resolve(providerId: string): AIProvider {
    const provider = this.providers.get(providerId);
    if (!provider) throw new Error("provider_unavailable");
    return provider;
  }
}

// Gemini adapter. The key lives only in the GEMINI_API_KEY Supabase secret.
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

class GeminiAdapter implements AIProvider {
  readonly id = "gemini";

  constructor(private readonly apiKey: string, private readonly modelId: string) {}

  async generate(request: AIRequest): Promise<AIResponse> {
    const language = request.locale === "ar" ? "Arabic" : "English";
    let response!: Response;
    const candidates = [this.modelId, "gemini-flash-latest", "gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-lite-latest"].filter((m, i, a) => a.indexOf(m) === i);
    for (const model of candidates) {
     try {
     for (let attempt = 0; ; attempt += 1) {
      response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent",
        {
          method: "POST",
          headers: { "x-goog-api-key": this.apiKey, "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: SYSTEM(language) }],
            },
            contents: [{ role: "user", parts: [{ text: request.input }] }],
            generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
          }),
          signal: AbortSignal.timeout(9000),
        },
      );
      if (response.status !== 429 && response.status !== 503 || attempt > 0) break;
      await new Promise((resolve) => setTimeout(resolve, 1000));
     }
     } catch (e) { console.error("model_fail", model, String(e)); response = new Response(null, { status: 504 }); }
     if (![400, 404, 429, 500, 503, 504].includes(response.status)) break;
    }
    if (!response.ok) { const b = await response.text().catch(() => ""); console.error("prov", response.status, b.slice(0,200)); throw new ProviderRequestError(response.status, b.slice(0, 160)); }

    const payload = await response.json();
    const raw = payload?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
    if (typeof raw !== "string" || !raw) throw new Error("invalid_provider_response");
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { throw new Error("invalid_provider_response"); }
    if (!parsed || typeof parsed !== "object") throw new Error("invalid_provider_response");
    const output = parsed as Record<string, unknown>;
    if (
      typeof output.title !== "string" || typeof output.prompt !== "string" || typeof output.summary !== "string" ||
      output.title.length > 500 || output.prompt.length > 20000 || output.summary.length > 4000
    ) throw new Error("invalid_provider_response");

    const usage = payload?.usageMetadata;
    return {
      id: crypto.randomUUID(),
      output: { title: output.title, prompt: output.prompt, summary: output.summary },
      usage: {
        ...(Number.isInteger(usage?.promptTokenCount) ? { inputTokens: usage.promptTokenCount } : {}),
        ...(Number.isInteger(usage?.candidatesTokenCount) ? { outputTokens: usage.candidatesTokenCount } : {}),
      },
      provenance: { providerId: this.id, modelId: this.modelId },
    };
  }
}

class ProviderRequestError extends Error {
  constructor(readonly status: number, readonly detail = "") {
    super("provider_request_failed");
  }
}

class AILayer {
  constructor(private readonly providers: ProviderRegistry) {}

  generate(request: AIRequest): Promise<AIResponse> {
    const providerId = Deno.env.get("AI_PROVIDER_ID") || "gemini";
    return this.providers.resolve(providerId).generate(request);
  }
}

const registry = new ProviderRegistry();
const geminiKey = Deno.env.get("GEMINI_API_KEY");
if (geminiKey) {
  registry.register(new GeminiAdapter(geminiKey, Deno.env.get("AI_MODEL_ID") || "gemini-flash-latest"));
}
const aiLayer = new AILayer(registry);

const allowedOrigins = new Set([
  "https://lookershub.com",
  "https://www.lookershub.com",
  "https://lookershub-prompts.vercel.app",
  "http://localhost:3000",
  "http://localhost:5173",
]);
const corsHeaders = (origin: string | null): Record<string, string> => ({
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

const json = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (origin && !allowedOrigins.has(origin)) return json({ error: "origin_not_allowed" }, 403, null);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin) });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, origin);
  if (Number(req.headers.get("content-length") || 0) > 20000) return json({ error: "request_too_large" }, 413, origin);

  const token = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json({ error: "unauthorized" }, 401, origin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !supabaseAnonKey) return json({ error: "server_configuration_error" }, 503, origin);

  let identity: { id: string; is_anonymous: boolean };
  try {
    const auth = await fetch(supabaseUrl + "/auth/v1/user", {
      headers: { apikey: supabaseAnonKey, Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(8000),
    });
    if (!auth.ok) return json({ error: "unauthorized" }, 401, origin);
    const user = await auth.json();
    if (typeof user.id !== "string" || user.is_anonymous !== true) return json({ error: "unauthorized" }, 401, origin);
    identity = { id: user.id, is_anonymous: true };
  } catch {
    return json({ error: "identity_verification_failed" }, 401, origin);
  }
  if (!geminiKey) return json({ error: "server_secret_missing" }, 503, origin);

  let body: { prompt?: unknown; language?: unknown };
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400, origin); }
  if (
    typeof body.prompt !== "string" ||
    body.prompt.trim().length < 3 ||
    body.prompt.length > 12000 ||
    (body.language !== undefined && body.language !== "en" && body.language !== "ar")
  ) {
    return json({ error: "invalid_request" }, 400, origin);
  }

  try {
    const result = await aiLayer.generate({
      input: body.prompt,
      locale: body.language === "ar" ? "ar" : "en",
    });
    return json({
      data: result,
      identity: { userId: identity.id, isAnonymous: identity.is_anonymous },
    }, 200, origin);
  } catch (error) {
    if (error instanceof ProviderRequestError) {
      return json({ error: "provider_request_failed", providerStatus: error.status, detail: error.detail }, 502, origin);
    }
    if (error instanceof Error && error.message === "provider_unavailable") {
      return json({ error: "provider_configuration_missing" }, 503, origin);
    }
    console.error("gen_fail", String(error)); return json({ error: "generation_failed", detail: String(error).slice(0, 120) }, 502, origin);
  }
});
