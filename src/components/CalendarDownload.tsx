import { Download } from 'lucide-react';
import { useState } from 'react';
import { buildCalendar } from '../lib/calendarExport';
import type { DayPlan, PlanAction } from '../types';

interface Props {
  actions: PlanAction[];
  plan: Pick<DayPlan, 'date' | 'mode'>;
  busy: boolean;
}

export function CalendarDownload({ actions, plan, busy }: Props) {
  const [failed, setFailed] = useState(false);
  function download() {
    setFailed(false);
    try {
      const file = new Blob([buildCalendar(actions, new Date())], { type: 'text/calendar;charset=utf-8' });
      const link = document.createElement('a');
      link.download = 'dayweave-' + (plan.mode === 'demo' ? 'demo-' : '') + plan.date + '.ics';
      link.href = URL.createObjectURL(file);
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }
    } catch {
      setFailed(true);
    }
  }
  return <section>
    <button type="button" className="button secondary" onClick={download} disabled={busy || !actions.length}>
      <Download size={16} aria-hidden="true"/>Download {plan.mode === 'demo' ? 'demo ' : ''}calendar (.ics)
    </button>
    <p className="tiny">Save just the titles and times above without writing to Google. Import the file or use Confirm &amp; add. Doing both may create duplicates.</p>
    {failed && <p role="alert">Couldn’t download this calendar. Check the selected times and try again.</p>}
  </section>;
}
