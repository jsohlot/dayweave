import { useState } from 'react';
import { ArrowUpRight, CalendarDays, RotateCcw, ScrollText } from 'lucide-react';
import { createRecoveryScenario, sampleAction } from './scenario';

type Phase = 'ready' | 'writing' | 'partial' | 'retrying' | 'complete' | 'error';
type AttemptResult = 'partial' | 'complete' | 'error';
type AttemptSummary = {
  label: 'Approval' | 'Retry';
  result: AttemptResult;
  events: number;
  rows: number;
};

const messages: Record<Phase, { title: string; detail: string }> = {
  ready: { title: 'Ready for your approval', detail: 'The first Sheets write will fail on purpose.' },
  writing: { title: 'Saving the sample event', detail: 'Dayweave is trying to add the event and its activity entry.' },
  partial: { title: 'Calendar saved. Sheets returned 503.', detail: 'The event is already there. Retry to record it in Sheets.' },
  retrying: { title: 'Checking what already saved', detail: 'Dayweave looks up the original Calendar event before retrying the Sheets write.' },
  complete: { title: 'Recovered with no duplicate event', detail: 'Dayweave reused the original event and saved one activity row.' },
  error: { title: 'The sample could not finish', detail: 'Reset the sample to try again.' },
};

export function RecoveryDemo() {
  const [scenario, setScenario] = useState(createRecoveryScenario);
  const [phase, setPhase] = useState<Phase>('ready');
  const [counts, setCounts] = useState(scenario.counts);
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);
  const [previousRun, setPreviousRun] = useState<AttemptSummary[]>([]);
  const busy = phase === 'writing' || phase === 'retrying';
  const canApply = phase === 'ready' || phase === 'partial';

  async function apply() {
    if (!canApply) return;
    const isApproval = phase === 'ready';
    const label = isApproval ? 'Approval' : 'Retry';
    setPhase(isApproval ? 'writing' : 'retrying');

    function recordAttempt(result: AttemptResult, next = scenario.counts()) {
      setCounts(next);
      setAttempts(current => [...current, { label, result, events: next.events, rows: next.rows }]);
      setPhase(result);
    }

    try {
      const result = await scenario.applyApprovedAction();
      const next = scenario.counts();
      if (isApproval && result.status === 'created' && !result.logged && next.events === 1 && next.rows === 0) {
        recordAttempt('partial', next);
      } else if (!isApproval && result.status === 'already_exists' && result.logged && next.events === 1 && next.rows === 1 && next.calendarAttempts === 1 && next.appendAttempts === 2) {
        recordAttempt('complete', next);
      } else {
        recordAttempt('error', next);
      }
    } catch {
      recordAttempt('error');
    }
  }

  function reset() {
    const next = createRecoveryScenario();
    setPreviousRun(attempts);
    setAttempts([]);
    setScenario(next);
    setCounts(next.counts());
    setPhase('ready');
  }

  return (
    <main className="recovery">
      <header className="recovery-header">
        <a className="wordmark" href="./">dayweave<span>.</span></a>
        <a className="recording-link" href="./demo.html">Watch full demo <ArrowUpRight size={16} aria-hidden="true" /></a>
      </header>

      <div className="intro">
        <span className="sample-label">Synthetic workspace</span>
        <h1>Retry without<br />a duplicate event.</h1>
        <p>Approve a sample Calendar change. When the Sheets log fails, see how Dayweave retries the log and keeps the original event.</p>
      </div>

      <div className="recovery-grid">
        <section className="card approval-card" aria-labelledby="approval-heading">
          <h2 id="approval-heading">Review the Calendar change</h2>
          <div className="sample-event">
            <CalendarDays size={22} aria-hidden="true" />
            <div>
              <strong>{sampleAction.title}</strong>
              <span>Mon, Sep 14, 2026 · <time dateTime={sampleAction.start}>12:30 p.m.</time>–<time dateTime={sampleAction.end}>1:00 p.m.</time> PDT</span>
              <span>Sample primary calendar</span>
            </div>
          </div>
          <div className="controls">
            <button type="button" className="primary" disabled={!canApply} onClick={() => void apply()}>
              {phase === 'ready' ? 'Approve sample event' : phase === 'writing' ? 'Saving sample event…' : phase === 'retrying' ? 'Retrying Sheets log…' : 'Retry Sheets log'}
            </button>
            <button type="button" className="secondary" disabled={busy || phase === 'ready'} onClick={reset}>
              <RotateCcw size={16} aria-hidden="true" /> Reset
            </button>
          </div>
        </section>

        <section className="card results-card" aria-labelledby="results-heading">
          <h2 id="results-heading">What saved</h2>
          <dl className="counts">
            <div><dt><CalendarDays size={17} aria-hidden="true" /> Calendar events</dt><dd>{counts.events}</dd></div>
            <div><dt><ScrollText size={17} aria-hidden="true" /> Sheets activity rows</dt><dd>{counts.rows}</dd></div>
          </dl>
          <div className={`result ${phase}`} role="status">
            <strong>{messages[phase].title}</strong>
            <p>{messages[phase].detail}</p>
          </div>
        </section>
      </div>

      {previousRun.length > 0 && (
        <section className="card previous-run" aria-labelledby="previous-run-heading">
          <h2 id="previous-run-heading">Previous run</h2>
          <ol className="previous-attempts">
            {previousRun.map(({ label, result, events, rows }) => (
              <li key={label}>
                <h3>{label}</h3>
                <p>{messages[result].title}</p>
                <dl className="counts">
                  <div><dt>Calendar events</dt><dd>{events}</dd></div>
                  <div><dt>Sheets activity rows</dt><dd>{rows}</dd></div>
                </dl>
              </li>
            ))}
          </ol>
        </section>
      )}

      <footer>This sample runs Dayweave’s recovery code against simulated responses in browser memory. It needs no sign-in and contacts no Google services.</footer>
    </main>
  );
}
