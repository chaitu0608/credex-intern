export type Message = {
  id: string;
  from: "builder" | "helper" | "ai" | "system";
  name: string;
  text: string;
  at: number;
};

export type HelpRequest = {
  id: string;
  title: string;
  status: "ai" | "waiting" | "live" | "solved";
  helperName?: string;
  resolution?: string;
  messages: Message[];
};

type Action =
  | { type: "escalate" | "ai-solved"; token: string }
  | { type: "message"; role: "builder"; token: string; text: string }
  | { type: "solve"; token: string; resolution: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Thin HTTP client for the Unstuck app API. */
export class UnstuckClient {
  constructor(private base: string) {}

  private async call<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.base}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
    return body;
  }

  create(input: { title: string; errorLog: string; details: string; tool: string; builderName: string }) {
    return this.call<{ id: string; builderToken: string }>("/api/requests", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  async get(id: string) {
    return (await this.call<{ request: HelpRequest }>(`/api/requests/${encodeURIComponent(id)}`)).request;
  }

  act(id: string, action: Action) {
    return this.call<{ ok: true }>(`/api/requests/${encodeURIComponent(id)}`, {
      method: "POST",
      body: JSON.stringify(action),
    });
  }

  /** Poll until `done(request)` is true or the timeout passes; returns the latest state either way. */
  async waitFor(id: string, done: (r: HelpRequest) => boolean, timeoutMs: number) {
    const deadline = Date.now() + timeoutMs;
    let r = await this.get(id);
    while (!done(r) && Date.now() < deadline) {
      await sleep(Math.min(1500, Math.max(0, deadline - Date.now())));
      r = await this.get(id);
    }
    return r;
  }
}
