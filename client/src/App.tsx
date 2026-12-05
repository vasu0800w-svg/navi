import { useEffect, useRef, useState } from "react";
import type { PublicSession } from "@companion/contracts";
import { createSession, loadExistingSession, showSolution, startNewRun, submitTurn } from "./api";
import { Ambient } from "./components/Ambient";
import { HomePage } from "./components/HomePage";
import { type Marks } from "./components/ArrayBoard";
import { Workspace } from "./components/Workspace";

const emptyMarks: Marks = { low: null, high: null, mid: null };

export function App() {
  const [view, setView] = useState<"home" | "learn">("home");
  const [session, setSession] = useState<PublicSession | null>(null);
  const [marks, setMarks] = useState<Marks>(emptyMarks);
  const [mode, setMode] = useState<keyof Marks>("mid");
  const [message, setMessage] = useState("");
  const [indexText, setIndexText] = useState("");
  const [playback, setPlayback] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const busyRef = useRef(false);

  useEffect(() => {
    let active = true;
    loadExistingSession()
      .then((next) => {
        if (active && next) setSession(next);
      })
      .catch(() => {
        if (active) setError("Navi could not be reached. Start the server, then reload.");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (session?.solution) setPlayback(0);
  }, [session?.id, session?.solution]);

  function place(index: number) {
    setMarks((current) => ({ ...current, [mode]: current[mode] === index ? null : index }));
  }

  function clearDraft() {
    setMarks(emptyMarks);
    setMessage("");
    setIndexText("");
    setMode("mid");
  }

  async function run(task: () => Promise<PublicSession>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      setSession(await task());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function openWorkspace() {
    setView("learn");
    if (session) return;
    await run(createSession);
  }

  async function onSubmit() {
    if (!session || session.status === "completed") return;
    const proposedIndex = indexText.trim() === "" ? null : Number(indexText);
    const safeIndex =
      proposedIndex !== null && Number.isInteger(proposedIndex) && proposedIndex >= 0 && proposedIndex <= 8
        ? proposedIndex
        : null;
    if (indexText.trim() !== "" && safeIndex === null) {
      setError("The final index must be a whole number from 0 to 8, or left blank.");
      return;
    }
    const idempotencyKey = crypto.randomUUID();
    await run(async () => {
      const next = await submitTurn(session.id, {
        message,
        proposedIndex: safeIndex,
        marks: marks.low === null && marks.high === null && marks.mid === null ? null : marks,
        idempotencyKey,
      });
      clearDraft();
      return next;
    });
  }

  return (
    <div className="relative min-h-screen text-ink">
      <Ambient />
      <div className="relative z-10">
      {view === "home" ? (
        <HomePage
          canContinue={Boolean(session)}
          onStart={() => void openWorkspace()}
          onHow={() => document.getElementById("how")?.scrollIntoView({ behavior: "smooth" })}
        />
      ) : (
        <Workspace
          session={session}
          marks={marks}
          mode={mode}
          message={message}
          indexText={indexText}
          playback={playback}
          busy={busy}
          error={error}
          onMode={setMode}
          onPlace={place}
          onMessage={setMessage}
          onIndex={setIndexText}
          onPlayback={setPlayback}
          onSubmit={() => void onSubmit()}
          onReveal={() => session && void run(() => showSolution(session.id))}
          onReset={() =>
            session &&
            void run(async () => {
              const next = await startNewRun(session.id);
              clearDraft();
              return next;
            })
          }
          onHome={() => setView("home")}
        />
      )}
      </div>
    </div>
  );
}
