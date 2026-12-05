import { useEffect, useRef } from "react";
import type { PublicSession } from "@companion/contracts";
import { Logo } from "./Logo";

const examples = [
  "Initial low = 0 and high = 8. Which mid should I check first, and why?",
  "I think the final index is 5. Here is the part I am unsure about:",
  "How does binary search decide which half of this array to set aside?",
];

const actionLabel = {
  summary: "Summary",
  hint: "Hint",
  clarify: "Clarification",
  redirect: "Redirect",
  reveal: "Worked solution",
} as const;

function sourceNote(source: "model" | "fallback" | "server"): { label: string; className: string } {
  if (source === "model") return { label: "Gemini", className: "text-teal" };
  if (source === "fallback") return { label: "Fallback — Gemini did not write this reply", className: "text-amber" };
  return { label: "Server", className: "text-mute" };
}

interface ConversationProps {
  session: PublicSession | null;
  message: string;
  indexText: string;
  busy: boolean;
  error: string;
  onMessage: (value: string) => void;
  onIndex: (value: string) => void;
  onSubmit: () => void;
  onReveal: () => void;
  onReset: () => void;
}

export function Conversation({
  session,
  message,
  indexText,
  busy,
  error,
  onMessage,
  onIndex,
  onSubmit,
  onReveal,
  onReset,
}: ConversationProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const closed = session?.status === "completed";
  const last = session?.timeline.at(-1);
  const revealNote =
    session?.latest?.action === "reveal" && last?.action !== "reveal" ? session.latest : null;

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [session?.timeline.length, session?.latest?.message, busy]);

  return (
    <section className="flex min-h-[32rem] flex-col rounded-3xl border border-line bg-graphite" aria-label="Conversation with Navi">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <Logo className="h-8 w-8" title="" />
        <div>
          <h2 className="font-display text-lg">Navi</h2>
          <p className="text-xs text-mute">Asks about this binary search only.</p>
        </div>
      </div>

      <div ref={scroller} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4" aria-live="polite" aria-relevant="additions">
        {session && session.timeline.length === 0 && !revealNote ? (
          <div className="enter rounded-2xl border border-dashed border-line p-4">
            <p className="text-sm leading-relaxed text-mute">
              Tell Navi your low, high, and each mid you inspect. A question about this array also uses one of your three turns.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              {examples.map((example) => (
                <button
                  key={example}
                  type="button"
                  disabled={closed || busy}
                  onClick={() => onMessage(example)}
                  className="rounded-2xl border border-line bg-panel px-3 py-2 text-left text-sm text-ink hover:border-teal/60 disabled:opacity-40"
                >
                  {example}
                  <span className="sr-only"> Fills the message. Does not send.</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {session && session.timeline.length > 0 ? (
          <p className="text-xs uppercase tracking-[0.14em] text-mute">This run · earlier turns stay here</p>
        ) : null}

        {session?.timeline.map((entry) => {
          const writtenBy = sourceNote(entry.source);
          return (
          <div key={entry.turn} className="enter flex flex-col gap-3">
            <div className="ml-8 rounded-2xl bg-panel px-3 py-3">
              <p className="text-xs uppercase tracking-[0.14em] text-mute">You · turn {entry.turn}</p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">{entry.learner}</p>
            </div>
            <div className="mr-6 rounded-2xl border border-line bg-charcoal px-3 py-3">
              <p className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-teal">
                <Logo className="h-4 w-4" title="Navi" />
                Navi · {actionLabel[entry.action]}
                {entry.action === "hint" && entry.hint ? ` ${entry.hint.level}` : ""}
              </p>
              <p className={`mt-2 text-xs ${writtenBy.className}`}>{writtenBy.label}</p>
              <p className="mt-2 leading-relaxed">{entry.tutorMessage}</p>
              {entry.clarification && entry.clarification !== entry.tutorMessage ? (
                <p className="mt-2 font-display text-lg">{entry.clarification}</p>
              ) : null}
              {entry.hint && entry.hint.text !== entry.tutorMessage ? (
                <p className="mt-2 border-l-2 border-teal pl-3">{entry.hint.text}</p>
              ) : null}
            </div>
          </div>
          );
        })}

        {revealNote ? (
          <div className="enter mr-6 rounded-2xl border border-line bg-charcoal px-3 py-3">
            <p className="text-xs uppercase tracking-[0.14em] text-teal">Navi · Worked solution</p>
            <p className={`mt-2 text-xs ${sourceNote(revealNote.source).className}`}>{sourceNote(revealNote.source).label}</p>
            <p className="mt-2 leading-relaxed">{revealNote.message}</p>
          </div>
        ) : null}

        {busy ? (
          <p className="text-sm text-mute" role="status">
            Working…
          </p>
        ) : null}
      </div>

      <form
        id="attempt"
        className="border-t border-line p-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <label className="block text-sm text-mute" htmlFor="final-index">
          Final index
          <span className="mt-0.5 block text-xs">Optional. 0 through 8. The index alone does not finish the run.</span>
          <input
            id="final-index"
            inputMode="numeric"
            value={indexText}
            disabled={!session || busy || closed}
            onChange={(event) => onIndex(event.target.value)}
            placeholder="0–8"
            className="mt-1 w-full rounded-2xl border border-line bg-charcoal px-3 py-2 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:opacity-50"
          />
        </label>
        <label className="mt-3 block text-sm text-mute" htmlFor="explanation">
          Message to Navi
          <textarea
            id="explanation"
            value={message}
            maxLength={1000}
            disabled={!session || busy || closed}
            onChange={(event) => onMessage(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                event.preventDefault();
                onSubmit();
              }
            }}
            placeholder="Write your trace, or ask about this binary search."
            className="mt-1 min-h-28 w-full resize-y rounded-2xl border border-line bg-charcoal px-3 py-3 text-base text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:opacity-50"
          />
        </label>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-mute">{message.length} / 1000 · Sending uses a turn, even if the box is blank.</p>
          <button
            type="submit"
            disabled={!session || busy || closed}
            className="rounded-full bg-teal px-4 py-2 text-sm font-display text-deep disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy ? "Please wait" : "Send"}
          </button>
        </div>
        {error ? (
          <p role="alert" className="mt-3 text-sm text-rose">
            {error}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            title="Opens the worked solution and ends an open run as Getting Started. Does not use a turn."
            disabled={!session || busy || Boolean(session?.solution)}
            onClick={onReveal}
            className="rounded-full border border-line px-3 py-2 text-sm hover:border-teal/60 disabled:opacity-40"
          >
            Show solution
            <span className="sr-only"> Opens the worked solution and ends an open run. Does not use a turn.</span>
          </button>
          <button
            type="button"
            title="Deletes this run and starts again at turn 0."
            disabled={!session || busy}
            onClick={onReset}
            className="rounded-full border border-line px-3 py-2 text-sm hover:border-teal/60 disabled:opacity-40"
          >
            Start new run
          </button>
        </div>
      </form>
    </section>
  );
}
