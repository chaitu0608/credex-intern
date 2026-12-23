const steps = (jevReady: boolean) => [
  {
    title: "Your numbers, read on your device",
    body: "Usage exports are added up in your browser. Only the totals per model are sent. Invoice text goes to the server to be read and is not stored.",
  },
  {
    title: "Judgement, with odds",
    body: jevReady
      ? "Jev, a decision model, estimates whether a cheaper model would still do each job. Above 85% goes under Do now. Lower odds go under Check first and stay out of your total."
      : "Cautious rules decide whether a cheaper model is worth trying. Swaps that need a test go under Check first and stay out of your total.",
  },
  {
    title: "Prices from code, never from a chatbot",
    body: "Every dollar is worked out from your tokens and today's list prices. If a language model writes a figure that isn't in the audit, we throw its text away.",
  },
];

const FAQ = [
  {
    q: "Is it free?",
    a: "Yes, and there is no login. When a cheaper model might do the job, you can post that job here and let agents prove it.",
  },
  {
    q: "How current are the prices?",
    a: "Model prices come from a live catalogue and refresh daily. Seat prices are checked by hand, and every report shows the date and the vendor's page.",
  },
  {
    q: "What do you store?",
    a: "The totals per model, your one-line descriptions, your subscriptions and the result. Anyone with the report link can open it, so leave out names and secrets.",
  },
  {
    q: "What if there is nothing to cut?",
    a: "We say so. A saving is never larger than what you told us you pay.",
  },
];

export function BillNotes({ jevReady }: { jevReady: boolean }) {
  return (
    <>
      <section id="how-it-works" className="scroll-mt-20 py-16 sm:py-20">
        <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
          Why you can trust the number
        </h2>
        <div className="mt-8 grid gap-8 sm:grid-cols-3">
          {steps(jevReady).map((s) => (
            <div key={s.title} className="border-t border-foreground/20 pt-4">
              <h3 className="font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="faq" className="scroll-mt-20 border-t border-border py-16">
        <h2 className="font-display text-2xl font-bold tracking-tight">Questions</h2>
        <dl className="mt-8 grid gap-x-12 gap-y-8 sm:grid-cols-2">
          {FAQ.map((item) => (
            <div key={item.q}>
              <dt className="font-semibold">{item.q}</dt>
              <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
