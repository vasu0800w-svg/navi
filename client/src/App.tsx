import { Ambient } from "./components/Ambient";
import { HomePage } from "./components/HomePage";
import { Workspace } from "./components/Workspace";
import { useLearningSession } from "./useLearningSession";

export function App() {
  const run = useLearningSession();

  return (
    <div className="relative min-h-screen text-ink">
      <Ambient />
      <div className="relative z-10">
        {run.view === "home" ? (
          <HomePage
            canContinue={Boolean(run.session)}
            onStart={() => void run.openWorkspace()}
            onHow={() => document.getElementById("how")?.scrollIntoView({ behavior: "smooth" })}
          />
        ) : (
          <Workspace
            session={run.session}
            marks={run.marks}
            mode={run.mode}
            message={run.message}
            indexText={run.indexText}
            playback={run.playback}
            busy={run.busy}
            error={run.error}
            onMode={run.setMode}
            onPlace={run.place}
            onMessage={run.setMessage}
            onIndex={run.setIndexText}
            onPlayback={run.setPlayback}
            onSubmit={() => void run.onSubmit()}
            onReveal={run.onReveal}
            onReset={run.onReset}
            onHome={run.goHome}
          />
        )}
      </div>
    </div>
  );
}
