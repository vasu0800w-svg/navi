import { Logo } from "./Logo";

const steps = [
  ["Try the problem", "Work the binary search on the array in front of you."],
  ["Explain your reasoning", "Write the bounds, the mids you inspect, and why each half stays or goes."],
  ["Receive a progressive hint", "If the trace is off, Navi gives one hint. A missing trace gets one clarifying question instead."],
  ["Demonstrate understanding", "A complete trace finishes the run. The label depends on whether a hint was used."],
  ["Get a personalised next step", "The run ends with one recommendation based on what you actually did."],
];

const features = [
  ["Guided tutoring", "Navi responds to your reasoning about this binary search. Unrelated questions are redirected."],
  ["Interactive solving", "Mark low, high, and mid on the array so you can see which part is still in play."],
  ["Progressive hints", "At most two hints. If the first turn uses the clarification, the second hint stays closed."],
  ["Understanding assessment", "The server checks the full search trace. Naming the index is not enough."],
  ["One next step", "Every finished run carries a single recommendation. There is no mastery percentage."],
];

interface HomePageProps {
  canContinue: boolean;
  onStart: () => void;
  onHow: () => void;
}

export function HomePage({ canContinue, onStart, onHow }: HomePageProps) {
  return (
    <div className="enter">
      <header className="border-b border-line/70 bg-[#07090c]/92">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <a href="#top" className="flex items-center gap-3" aria-label="NAVI">
          <Logo title="" />
          <span className="font-display text-lg tracking-wide" aria-hidden="true">NAVI</span>
        </a>
        <nav className="flex items-center gap-3 text-sm">
          <button type="button" onClick={onHow} className="rounded-full px-3 py-2 text-mute hover:text-ink">
            How it works
          </button>
          <button type="button" onClick={onStart} className="rounded-full bg-teal px-4 py-2 font-display text-deep">
            {canContinue ? "Continue" : "Start learning"}
          </button>
        </nav>
        </div>
      </header>

      <main id="top">
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-8 sm:px-8 lg:grid-cols-2 lg:pt-16">
          <div>
            <p className="font-display text-sm uppercase tracking-[0.22em] text-teal">Your AI learning companion</p>
            <h1 className="mt-4 font-display text-4xl leading-tight text-ink sm:text-6xl">
              Don't just get the answer. Understand it.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-mute">
              Navi guides you through one binary search. You explain each step. Navi asks, hints, and waits. The worked solution stays closed until you ask for it, or until three attempts are used.
            </p>
            <p className="mt-3 text-sm text-mute">Find your way to understanding.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" onClick={onStart} className="rounded-full bg-teal px-5 py-3 font-display text-deep">
                {canContinue ? "Continue learning" : "Start learning"}
              </button>
              <button type="button" onClick={onHow} className="rounded-full border border-line px-5 py-3 text-ink">
                How it works
              </button>
            </div>
          </div>
          <div className="rounded-3xl border border-line bg-graphite p-5">
            <p className="text-xs uppercase tracking-[0.16em] text-mute">The exercise you will open</p>
            <p className="mt-3 font-display text-2xl">Find 31 in a sorted array.</p>
            <p className="sr-only">Sorted preview: 3, 8, 12, 17, 23, 31, 38, 42, 56. Indexes 0 through 8.</p>
            <div className="mt-5 grid grid-cols-9 gap-1.5" aria-hidden="true">
              {[3, 8, 12, 17, 23, 31, 38, 42, 56].map((value, index) => (
                <div key={value} className="rounded-xl border border-line bg-panel py-3 text-center">
                  <div className="font-display text-lg">{value}</div>
                  <div className="text-xs text-mute">{index}</div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm leading-relaxed text-mute">
              You mark the range still in play. Navi reads the reasoning you write. This preview is the problem, not a finished search.
            </p>
          </div>
        </section>

        <section id="how" className="border-y border-line bg-[#161b22]/95">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
            <h2 className="font-display text-3xl">How it works</h2>
            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {steps.map(([title, detail], index) => (
                <li key={title} className="rounded-2xl border border-line bg-charcoal p-4">
                  <p className="font-display text-teal">Step {index + 1}</p>
                  <h3 className="mt-3 font-display text-lg">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-mute">{detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <h2 className="font-display text-3xl">What Navi does</h2>
          <ul className="mt-8 grid gap-4 md:grid-cols-2">
            {features.map(([title, detail]) => (
              <li key={title} className="rounded-2xl border border-line bg-graphite p-5">
                <h3 className="font-display text-xl">{title}</h3>
                <p className="mt-2 leading-relaxed text-mute">{detail}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
          <div className="rounded-3xl border border-line bg-graphite px-6 py-10 sm:px-10">
            <h2 className="font-display text-3xl">Ready to try the search?</h2>
            <p className="mt-3 max-w-2xl text-mute">
              One problem. Three turns. The array stays on screen the whole time.
            </p>
            <button type="button" onClick={onStart} className="mt-6 rounded-full bg-teal px-5 py-3 font-display text-deep">
              {canContinue ? "Continue learning" : "Start learning"}
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-[#07090c]/92">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-mute sm:px-8">
          <span className="inline-flex items-center gap-2">
            <Logo className="h-6 w-6" />
            NAVI
          </span>
          <span>Find your way to understanding. No account required.</span>
        </div>
      </footer>
    </div>
  );
}
