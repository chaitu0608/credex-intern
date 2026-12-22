import { currentUser } from "@/lib/auth";
import { subscribe } from "@/lib/realtime";
import { heartbeat } from "@/lib/store";
import { publish } from "@/lib/realtime";

/**
 * Server-Sent Events. Pushes {id} on any change (from any server instance, via
 * Postgres NOTIFY); clients refetch through the access-checked API.
 * ?presence=1 from a signed-in helper keeps them "online" while the stream is open.
 */
export async function GET(req: Request) {
  const user = await currentUser();
  const presence = new URL(req.url).searchParams.get("presence") === "1" && user?.helper ? user : null;
  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          cleanup();
        }
      };
      const unsubscribe = await subscribe((e) => send(e));
      const beat = async () => {
        if (presence) await heartbeat(presence.id).catch(() => {});
      };
      await beat();
      if (presence) await publish();
      const timer = setInterval(() => {
        send({ ping: Date.now() });
        void beat();
      }, 20_000);
      send({ hello: true });
      cleanup = () => {
        clearInterval(timer);
        unsubscribe();
        cleanup = () => {};
      };
      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
  });
}
