import type { PublicSession } from "@companion/contracts";
import { ArrayBoard, type Marks } from "./ArrayBoard";
import { Conversation } from "./Conversation";
import { Logo } from "./Logo";
import { Results } from "./Results";

interface WorkspaceProps {
  session: PublicSession | null;
  marks: Marks;
  mode: keyof Marks;
  message: string;
  indexText: string;
  playback: number;
  busy: boolean;
  error: string;
  onMode: (mode: keyof Marks) => void;
  onPlace: (index: number) => void;
  onMessage: (value: string) => void;
  onIndex: (value: string) => void;
  onPlayback: (index: number) => void;
  onSubmit: () => void;
  onReveal: () => void;
  onReset: () => void;
  onHome: () => void;
}

function Meter({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-[0.14em] text-mute">{label}</dt>
      <dd className="font-display text-lg">{value}</dd>
    </div>
  );
}

export function Workspace(props: WorkspaceProps) {
  const { session } = props;
  const closed = session?.status === "completed";

  return (
    <div className="enter">
      <a
        href="#attempt"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-20 focus:rounded-full focus:bg-teal focus:px-3 focus:py-2 focus:text-deep"
      >
        Skip to message
      </a>
      <header className="border-b border-line bg-[#07090c]/95">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <button type="button" onClick={props.onHome} aria-label="NAVI, back to the start" className="flex items-center gap-3">
            <Logo title="" />
            <span className="text-left">
              <span className="block font-display text-lg leading-none">NAVI</span>
              <span className="text-xs text-mute">Find your way to understanding.</span>
            </span>
          </button>
          <dl className="flex gap-6" aria-label="Run limits">
            <Meter label="Turns" value={session ? `${session.turnCount} / 3` : "—"} />
            <Meter label="Hints" value={session ? `${session.hintsUsed} / ${session.hintCap}` : "—"} />
            <Meter label="Question" value={session ? (session.clarificationUsed ? "Used" : "Open") : "—"} />
          </dl>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-5 py-6 sm:px-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(20rem,0.85fr)]">
        <section className="min-w-0 rounded-3xl border border-line bg-graphite px-5 py-6 sm:px-7">
          <p className="text-xs uppercase tracking-[0.16em] text-teal">Concept card</p>
          <h1 className="mt-2 font-display text-3xl">{session?.problem.title ?? "Binary search"}</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed">
            {session?.problem.prompt ?? "Loading the exercise."}
          </p>
          <p className="mt-4 text-sm text-mute">
            Write the trace in the panel. Navi will not switch to a different problem.
          </p>
          {session?.hintCap === 1 && session.status === "in_progress" ? (
            <p className="mt-3 text-sm text-amber">The clarification was used, so Hint 2 is closed for this run.</p>
          ) : null}
          {session ? (
            <ArrayBoard
              values={session.problem.array}
              marks={props.marks}
              mode={props.mode}
              onMode={props.onMode}
              onPlace={props.onPlace}
              disabled={props.busy || Boolean(closed)}
              solution={session.solution}
              playback={props.playback}
              onPlayback={props.onPlayback}
            />
          ) : (
            <p className="mt-8 text-mute">Loading the array.</p>
          )}
        </section>

        <div className="flex min-w-0 flex-col gap-4">
          {session?.outcome ? <Results session={session} busy={props.busy} onReset={props.onReset} /> : null}
          <Conversation
            session={session}
            message={props.message}
            indexText={props.indexText}
            busy={props.busy}
            error={props.error}
            onMessage={props.onMessage}
            onIndex={props.onIndex}
            onSubmit={props.onSubmit}
            onReveal={props.onReveal}
            onReset={props.onReset}
          />
        </div>
      </main>
    </div>
  );
}
