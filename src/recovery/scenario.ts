import { createGoogleProvider } from '../lib/google';
import type { DayPlan, PlanAction } from '../types';

export const sampleAction: PlanAction = {
  id: 'sample-lunch',
  kind: 'lunch',
  title: 'Lunch break',
  description: 'A 30-minute break in the sample calendar.',
  start: '2026-09-14T12:30:00-07:00',
  end: '2026-09-14T13:00:00-07:00',
  evidenceIds: [],
  selected: true,
};

const samplePlan: DayPlan = {
  id: 'recovery-demo',
  date: '2026-09-14',
  timeZone: 'America/Los_Angeles',
  generatedAt: '2026-09-13T18:00:00Z',
  mode: 'live',
  headline: '',
  summary: '',
  cards: [],
  actions: [sampleAction],
  evidence: [],
  events: [],
  trace: [],
  warnings: [],
  aiUsed: false,
};

const subject = 'dayweave-recovery-demo';
const sheetId = 'sample-workbook';
const eventsUrl = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const activityUrl = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/Activity!A:H`;

export function createRecoveryScenario() {
  const storage = new Map([[`dayweave:google:${subject}:spreadsheet`, sheetId]]);
  const events = new Map<string, { id: string }>();
  const rows: string[][] = [];
  let calendarAttempts = 0;
  let appendAttempts = 0;
  let failNextAppend = true;

  const provider = createGoogleProvider('synthetic-demo-token', undefined, {
    storage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => { storage.set(key, value); },
      removeItem: key => { storage.delete(key); },
    },
    // No routes fall through to the browser's fetch.
    async fetch(input, init) {
      const url = new URL(input);
      const route = url.origin + decodeURIComponent(url.pathname);
      const method = init.method;
      if (method === 'GET' && route === 'https://openidconnect.googleapis.com/v1/userinfo') {
        return Response.json({ sub: subject });
      }
      if (route === eventsUrl && method === 'GET') {
        return Response.json({ items: [...events.values()], timeZone: samplePlan.timeZone });
      }
      if (route === eventsUrl && method === 'POST') {
        calendarAttempts++;
        const event: { id: string } = JSON.parse(String(init.body));
        if (events.has(event.id)) return Response.json({}, { status: 409 });
        events.set(event.id, event);
        return Response.json(event);
      }
      if (method === 'GET' && route.startsWith(`${eventsUrl}/`)) {
        const event = events.get(route.slice(eventsUrl.length + 1));
        return event ? Response.json(event) : Response.json({}, { status: 404 });
      }
      if (route === activityUrl && method === 'GET') return Response.json({ values: rows });
      if (route === `${activityUrl}:append` && method === 'POST') {
        appendAttempts++;
        if (failNextAppend) {
          failNextAppend = false;
          return Response.json({}, { status: 503 });
        }
        const { values }: { values: string[][] } = JSON.parse(String(init.body));
        rows.push(...values);
        return Response.json({ updates: { updatedRows: values.length } });
      }
      throw new Error(`Unexpected synthetic request: ${method} ${route}`);
    },
  });

  return {
    applyApprovedAction: async () => (await provider.applyActions(samplePlan, [sampleAction.id]))[0],
    counts: () => ({ events: events.size, rows: rows.length, calendarAttempts, appendAttempts }),
  };
}
