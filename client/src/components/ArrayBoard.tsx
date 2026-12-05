import { useRef } from "react";
import type { WorkedSolution } from "@companion/contracts";

export interface Marks {
  low: number | null;
  high: number | null;
  mid: number | null;
}

interface ArrayBoardProps {
  values: number[];
  marks: Marks;
  mode: keyof Marks;
  onMode: (mode: keyof Marks) => void;
  onPlace: (index: number) => void;
  disabled: boolean;
  solution: WorkedSolution | null;
  playback: number;
  onPlayback: (index: number) => void;
}

const modes: Array<{ id: keyof Marks; label: string; hint: string }> = [
  { id: "low", label: "Low", hint: "Left edge of the range still in play" },
  { id: "high", label: "High", hint: "Right edge of the range still in play" },
  { id: "mid", label: "Mid", hint: "The middle index you would inspect" },
];

function comparisonLabel(comparison: WorkedSolution["steps"][number]["comparison"]): string {
  if (comparison === "target_greater") return "31 is greater, so the left half is set aside";
  if (comparison === "target_smaller") return "31 is smaller, so the right half is set aside";
  return "the target is found";
}

export function ArrayBoard({
  values,
  marks,
  mode,
  onMode,
  onPlace,
  disabled,
  solution,
  playback,
  onPlayback,
}: ArrayBoardProps) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const step = solution?.steps[playback] ?? null;
  const shown: Marks = step ? { low: step.low, high: step.high, mid: step.mid } : marks;
  const hasRange = shown.low !== null && shown.high !== null;
  const rangeStart = hasRange ? Math.min(shown.low as number, shown.high as number) : null;
  const rangeEnd = hasRange ? Math.max(shown.low as number, shown.high as number) : null;
  const reversed = shown.low !== null && shown.high !== null && shown.low > shown.high;

  return (
    <section aria-labelledby="array-heading" className="mt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="array-heading" className="font-display text-2xl">
            Sorted array
          </h2>
          <p className="mt-1 text-sm text-mute">Indexes 0 through 8. Target 31.</p>
        </div>
        <div className="flex rounded-full border border-line bg-charcoal p-1" role="radiogroup" aria-label="Marker to place">
          {modes.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={mode === item.id}
              aria-label={`${item.label}. ${item.hint}`}
              title={item.hint}
              disabled={disabled || Boolean(solution)}
              onClick={() => onMode(item.id)}
              className={`rounded-full px-3 py-1.5 text-sm transition ${
                mode === item.id ? "bg-teal text-deep" : "text-mute hover:text-ink"
              } disabled:cursor-not-allowed disabled:opacity-40`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-3 text-sm text-mute">
        {solution
          ? "Cells outside the highlighted range have been set aside for this inspection."
          : `Choose ${mode}, then press a cell. Arrow keys move across the array. Press again to clear that marker.`}
      </p>
      <div className="mt-4 min-w-0 overflow-x-auto pb-2">
        <div className="grid min-w-[36rem] grid-cols-9 gap-2">
          {values.map((value, index) => {
            const tags = [
              shown.low === index ? "Low" : "",
              shown.high === index ? "High" : "",
              shown.mid === index ? "Mid" : "",
            ].filter(Boolean);
            const inRange = rangeStart !== null && rangeEnd !== null && index >= rangeStart && index <= rangeEnd;
            const discarded = rangeStart !== null && rangeEnd !== null && !inRange;
            return (
              <button
                key={index}
                ref={(node) => {
                  buttons.current[index] = node;
                }}
                type="button"
                disabled={disabled || Boolean(solution)}
                aria-label={`Value ${value}, index ${index}${tags.length ? `, ${tags.join(" and ")}` : ""}${
                  discarded ? ", set aside" : inRange ? ", still in play" : ""
                }`}
                onClick={() => onPlace(index)}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                  event.preventDefault();
                  const next = index + (event.key === "ArrowRight" ? 1 : -1);
                  buttons.current[next]?.focus();
                }}
                className={`flex min-h-24 flex-col items-center justify-between rounded-2xl border px-1 py-2 text-center transition duration-200 ${
                  shown.mid === index
                    ? "scale-[1.03] border-teal bg-teal text-deep"
                    : discarded
                      ? "border-line bg-charcoal text-mute opacity-45"
                      : inRange
                        ? "border-teal/50 bg-[#14302e] text-ink"
                        : "border-line bg-panel text-ink"
                } hover:border-teal/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:cursor-default`}
              >
                <span className="text-xs uppercase tracking-[0.12em]">{tags.join(" · ") || (discarded ? "Out" : "·")}</span>
                <span className="font-display text-2xl leading-none">{value}</span>
                <span className="text-xs">{index}</span>
              </button>
            );
          })}
        </div>
      </div>
      {reversed ? (
        <p className="mt-2 text-sm text-amber" role="status">Low is to the right of high, so this range is empty.</p>
      ) : null}
      {hasRange && !reversed ? (
        <p className="mt-2 text-sm text-mute">
          In play: indexes {rangeStart} to {rangeEnd}. Everything outside that is set aside.
        </p>
      ) : null}
      {step ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="rounded-full border border-line px-3 py-1.5 text-sm disabled:opacity-40"
            onClick={() => onPlayback(Math.max(0, playback - 1))}
            disabled={playback === 0}
          >
            Previous inspection
          </button>
          <p className="text-sm" aria-live="polite">
            Inspection {step.iteration}: low {step.low}, high {step.high}, mid {step.mid} holds {step.value}. {comparisonLabel(step.comparison)}. Update: {step.update}.
          </p>
          <button
            type="button"
            className="rounded-full border border-line px-3 py-1.5 text-sm disabled:opacity-40"
            onClick={() => onPlayback(Math.min((solution?.steps.length ?? 1) - 1, playback + 1))}
            disabled={!solution || playback === solution.steps.length - 1}
          >
            Next inspection
          </button>
        </div>
      ) : null}
    </section>
  );
}
