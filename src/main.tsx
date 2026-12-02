import { StrictMode, useEffect, useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const outcomes = { solo: "Solved solo", hint: "Used a hint", stuck: "Got stuck" } as const;
type Outcome = keyof typeof outcomes;
type Problem = { title: string; topic: string };
type Attempt = Problem & { id: number; outcome: Outcome; notes: string; created_at: string };
type Dashboard = {
  attempts: Attempt[];
  patterns: string[];
  topics: { topic: string; attempts: number; solo: number }[];
  queue: (Problem & { reason: string })[];
};

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, options);
  if (!response.ok) throw new Error("The server returned an error.");
  return response.json() as Promise<T>;
}

function App() {
  const [data, setData] = useState<Dashboard>();
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [outcome, setOutcome] = useState<Outcome>("solo");
  const [notes, setNotes] = useState("");
  const [revealed, setRevealed] = useState<{ title: string; notes: string }>();
  const [saving, setSaving] = useState(false);
  const titleInput = useRef<HTMLInputElement>(null);

  async function refresh() {
    setError("");
    try {
      setData(await request<Dashboard>("/api/dashboard"));
    } catch {
      setError("Couldn’t load your practice data. Check that the server is running and retry.");
    }
  }

  useEffect(() => { void refresh(); }, []);

  function selectProblem(problem: Problem) {
    setTitle(problem.title);
    setTopic(problem.topic);
    setOutcome("solo");
    setNotes("");
    setRevealed(undefined);
    setFeedback("");
    setSaveError("");
    titleInput.current?.focus();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !topic.trim() || saving) return;
    setSaveError("");
    setFeedback("");
    setSaving(true);
    try {
      const previous = data?.attempts.find(
        attempt => attempt.title.toLowerCase() === title.trim().toLowerCase()
          && attempt.outcome !== "solo" && attempt.notes,
      );
      await request("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, topic, outcome, notes }),
      });
      setRevealed(previous && { title: previous.title, notes: previous.notes });
      setFeedback("Attempt saved.");
      setTitle("");
      setTopic("");
      setNotes("");
      setOutcome("solo");
      await refresh();
    } catch {
      setSaveError("Couldn’t save your attempt. Please retry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <header><div className="wrap brand"><span className="mark" aria-hidden="true">⌘</span> Pattern Practice</div></header>
      <main className="wrap">
        <h1>Practice dashboard</h1>
        {error && <p role="alert" className="error">{error} <button onClick={() => void refresh()}>Retry</button></p>}
        {!data && !error && <p role="status">Loading practice data…</p>}
        {data && (
          <div className="layout">
            <div className="stack">
              <section className="panel" aria-labelledby="queue">
                <h2 id="queue">Next practice session</h2>
                <p className="muted">Pick a problem, then log how it went.</p>
                <ul className="queue">
                  {data.queue.map(problem => (
                    <li key={problem.title}>
                      <div><span className="tag">{problem.reason}</span><strong>{problem.title}</strong><small>{problem.topic}</small></div>
                      <button type="button" disabled={saving} aria-label={`Practice ${problem.title}`} onClick={() => selectProblem(problem)}>Practice</button>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="panel" aria-labelledby="patterns">
                <h2 id="patterns">Progress by pattern</h2>
                {data.topics.length === 0 && <p className="muted">Log an attempt to see your progress here.</p>}
                {data.topics.map(stats => (
                  <div className="metric" key={stats.topic}>
                    <div><strong>{stats.topic}</strong><span>{stats.solo} of {stats.attempts} solved solo</span></div>
                    <progress aria-label={stats.topic} max={stats.attempts} value={stats.solo} />
                  </div>
                ))}
              </section>
            </div>
            <div className="stack">
              <section className="panel" aria-labelledby="log">
                <h2 id="log">Log an attempt</h2>
                <form onSubmit={save}>
                  <fieldset disabled={saving}>
                    <label>Problem<input ref={titleInput} required maxLength={120} value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Number of Islands" /></label>
                    <label>Pattern<input required maxLength={120} list="pattern-options" value={topic} onChange={e => setTopic(e.target.value)} placeholder="Choose or type a pattern" /></label>
                    <datalist id="pattern-options">{[...new Set([...data.patterns, ...data.topics.map(stats => stats.topic)])].map(pattern => <option key={pattern} value={pattern} />)}</datalist>
                    <label>Outcome<select value={outcome} onChange={e => setOutcome(e.target.value as Outcome)}>{Object.entries(outcomes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                    <label>Notes <span className="muted">(optional)</span><textarea rows={3} maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} placeholder="What clue did you miss?" /></label>
                    <button className="primary" disabled={!title.trim() || !topic.trim()}>{saving ? "Saving…" : "Save attempt"}</button>
                  </fieldset>
                </form>
                {feedback && <p role="status">{feedback}</p>}
                {saveError && <p role="alert" className="error">{saveError}</p>}
                {revealed && <div className="note"><strong>Previous missed clue for {revealed.title}</strong><p>{revealed.notes}</p></div>}
              </section>
              <section className="panel" aria-labelledby="history">
                <h2 id="history">Attempt history</h2>
                {data.attempts.length === 0 ? <p className="muted">No attempts yet.</p> :
                  <ul className="history">{data.attempts.map(attempt => (
                    <li key={attempt.id}>
                      <strong>{attempt.title}</strong>
                      <small>{outcomes[attempt.outcome]} · {attempt.topic} · {new Date(attempt.created_at).toLocaleDateString()}</small>
                    </li>
                  ))}</ul>}
              </section>
            </div>
          </div>
        )}
      </main>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
