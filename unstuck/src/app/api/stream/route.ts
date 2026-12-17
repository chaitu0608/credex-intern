import { bus, helperConnect } from "@/lib/store";

/**
 * Server-Sent Events: pushes {id} whenever something changes; clients refetch.
 * ?helper=<name> also registers presence for as long as the stream is open.
 */
export async function GET(req: Request) {
  const helper = new URL(req.url).searchParams.get("helper")?.trim().slice(0, 40);
  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          cleanup();
        }
      };
      const onChange = (e: { id?: string }) => send(e);
      bus().on("change", onChange);
      const leave = helper ? helperConnect(helper) : () => {};
      const ping = setInterval(() => send({ ping: Date.now() }), 20_000);
      send({ hello: true });
      cleanup = () => {
        clearInterval(ping);
        bus().off("change", onChange);
        leave();
        cleanup = () => {};
      };
      req.signal.addEventListener("abort", () => {
        cleanup();
        try { controller.close(); } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
