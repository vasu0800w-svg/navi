import type { PublicSession } from "@companion/contracts";

const titles = {
  demonstrated_understanding: "Demonstrated Understanding",
  developing: "Developing",
  getting_started: "Getting Started",
} as const;

function evidence(session: PublicSession): string {
  if (session.outcome === "demonstrated_understanding") {
    return session.clarificationUsed
      ? "The trace matched the search. A clarification was used, and no hint was used."
      : "The trace matched the search, and no hint was used.";
  }
  if (session.outcome === "developing") {
    const hints = session.hintsUsed === 1 ? "1 hint" : `${session.hintsUsed} hints`;
    return `The trace matched the search after ${hints}.`;
  }
  if (session.terminalReason === "exhausted") {
    return "Three attempts were used without a complete trace, so the worked solution was opened.";
  }
  return "The worked solution was requested before the trace was complete.";
}

interface ResultsProps {
  session: PublicSession;
  onReset: () => void;
  busy: boolean;
}

export function Results({ session, onReset, busy }: ResultsProps) {
  if (!session.outcome) return null;
  return (
    <section className="enter rounded-3xl border border-teal/40 bg-[#10211f] p-5" aria-labelledby="result-title" aria-live="polite">
      <p className="text-xs uppercase tracking-[0.16em] text-teal">This run</p>
      <h2 id="result-title" className="mt-2 font-display text-3xl">
        {titles[session.outcome]}
      </h2>
      <p className="mt-3 leading-relaxed text-mute">{evidence(session)}</p>
      <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
        <div className="rounded-2xl bg-charcoal px-3 py-3">
          <dt className="text-mute">Turns</dt>
          <dd className="mt-1 font-display text-xl">{session.turnCount} / 3</dd>
        </div>
        <div className="rounded-2xl bg-charcoal px-3 py-3">
          <dt className="text-mute">Hints</dt>
          <dd className="mt-1 font-display text-xl">
            {session.hintsUsed} / {session.hintCap}
          </dd>
        </div>
        <div className="rounded-2xl bg-charcoal px-3 py-3">
          <dt className="text-mute">Question</dt>
          <dd className="mt-1 font-display text-xl">{session.clarificationUsed ? "Used" : "Not used"}</dd>
        </div>
      </dl>
      {session.recommendation ? (
        <div className="mt-4 border-t border-white/10 pt-4">
          <h3 className="text-xs uppercase tracking-[0.16em] text-teal">Next step</h3>
          <p className="mt-2 text-lg leading-relaxed">{session.recommendation}</p>
        </div>
      ) : null}
      <button
        type="button"
        onClick={onReset}
        disabled={busy}
        className="mt-5 rounded-full bg-teal px-4 py-2 font-display text-deep disabled:opacity-40"
      >
        Start new run
      </button>
    </section>
  );
}
