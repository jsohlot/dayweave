import { describe, expect, it } from 'vitest';
import { buildCalendar } from './calendarExport';
import type { PlanAction } from '../types';

const encoder = new TextEncoder();
const NOW = new Date('2026-09-13T18:05:09.123Z');

function utf8ByteLength(value: string): number {
  return encoder.encode(value).length;
}

function makeAction(overrides: Partial<PlanAction> = {}): PlanAction {
  return {
    id: '2026-09-14-coffee-1789402200000-1789403100000',
    kind: 'coffee',
    title: 'Coffee break',
    description: 'Synthetic private reasoning that must never be exported.',
    start: '2026-09-14T09:10:00.000-07:00',
    end: '2026-09-14T09:25:00.000-07:00',
    evidenceIds: ['pref-coffee', 'coffee-pattern', 'gmail-receipt-99'],
    selected: false,
    ...overrides,
  };
}

function physicalLines(ics: string): string[] {
  return ics.replace(/\r\n$/, '').split('\r\n');
}

function unfoldedLines(ics: string): string[] {
  return ics.replace(/\r\n[ \t]/g, '').replace(/\r\n$/, '').split('\r\n');
}

function parseEvents(ics: string): Array<Map<string, string>> {
  const events: Array<Map<string, string>> = [];
  let current: Map<string, string> | null = null;
  for (const line of unfoldedLines(ics)) {
    if (line === 'BEGIN:VEVENT') {
      current = new Map();
      continue;
    }
    if (line === 'END:VEVENT') {
      expect(current).not.toBeNull();
      events.push(current!);
      current = null;
      continue;
    }
    if (current) {
      const colon = line.indexOf(':');
      expect(colon).toBeGreaterThan(0);
      current.set(line.slice(0, colon), line.slice(colon + 1));
    }
  }
  expect(current).toBeNull();
  return events;
}

describe('calendarExport buildCalendar', () => {
  it('exports all passed actions as VEVENTs regardless of selected state', () => {
    const actions: PlanAction[] = [
      makeAction({
        id: 'action-sleep-1',
        kind: 'sleep',
        title: 'Wind down for tomorrow',
        start: '2026-09-13T22:15:00.000-07:00',
        end: '2026-09-13T22:45:00.000-07:00',
        selected: true,
      }),
      makeAction({
        id: 'action-coffee-2',
        kind: 'coffee',
        title: 'Coffee break',
        start: '2026-09-14T09:10:00.000-07:00',
        end: '2026-09-14T09:25:00.000-07:00',
        selected: false,
      }),
      makeAction({
        id: 'action-lunch-3',
        kind: 'lunch',
        title: 'Lunch break',
        start: '2026-09-14T12:30:00.000-07:00',
        end: '2026-09-14T13:00:00.000-07:00',
        selected: true,
      }),
      makeAction({
        id: 'action-activity-4',
        kind: 'activity',
        title: 'Afternoon walk',
        start: '2026-09-14T16:00:00.000-07:00',
        end: '2026-09-14T16:20:00.000-07:00',
        selected: false,
      }),
    ];

    const ics = buildCalendar(actions, NOW);
    const lines = unfoldedLines(ics);
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines[lines.length - 1]).toBe('END:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines.some(line => /^PRODID:.+$/.test(line))).toBe(true);

    const events = parseEvents(ics);
    expect(events).toHaveLength(actions.length);
    expect(events.map(e => e.get('SUMMARY'))).toEqual([
      'Wind down for tomorrow',
      'Coffee break',
      'Lunch break',
      'Afternoon walk',
    ]);
    for (const event of events) {
      expect(event.get('UID')).toBeTruthy();
      expect(event.get('DTSTAMP')).toBe('20260913T180509Z');
      expect(event.get('DTSTART')).toMatch(/^\d{8}T\d{6}Z$/);
      expect(event.get('DTEND')).toMatch(/^\d{8}T\d{6}Z$/);
    }
  });

  it('uses CRLF line endings exclusively', () => {
    const ics = buildCalendar([
      makeAction({
        title: 'Long title with folding ' + 'word '.repeat(25),
      }),
    ], NOW);

    expect(ics).toContain('\r\n');
    expect(ics).not.toMatch(/(?<!\r)\n/);
    expect(ics).not.toMatch(/\r(?!\n)/);
  });

  it('converts offset and UTC timestamps to UTC DATE-TIME values', () => {
    const actions: PlanAction[] = [
      makeAction({
        id: 'utc-cross-forward',
        title: 'Evening wind-down',
        start: '2026-09-13T22:45:00.000-07:00',
        end: '2026-09-13T23:15:00.000-07:00',
      }),
      makeAction({
        id: 'utc-cross-backward',
        title: 'Early routine',
        start: '2026-09-14T00:15:00+05:30',
        end: '2026-09-14T01:00:00+05:30',
      }),
      makeAction({
        id: 'utc-zulu',
        title: 'UTC slot',
        start: '2026-09-14T19:30:45Z',
        end: '2026-09-14T20:00:15Z',
      }),
    ];

    const ics = buildCalendar(actions, NOW);
    const events = parseEvents(ics);

    expect(events[0].get('DTSTART')).toBe('20260914T054500Z');
    expect(events[0].get('DTEND')).toBe('20260914T061500Z');
    expect(events[1].get('DTSTART')).toBe('20260913T184500Z');
    expect(events[1].get('DTEND')).toBe('20260913T193000Z');
    expect(events[2].get('DTSTART')).toBe('20260914T193045Z');
    expect(events[2].get('DTEND')).toBe('20260914T200015Z');
    expect(events.every(e => e.get('DTSTAMP') === '20260913T180509Z')).toBe(true);
    expect(ics).not.toContain('TZID');
  });

  it('generates a stable UID per action independent of export time or ordering', () => {
    const first = makeAction({ id: 'stable-action-alpha', title: 'Alpha' });
    const second = makeAction({
      id: 'stable-action-beta',
      kind: 'lunch',
      title: 'Beta',
      start: '2026-09-14T12:30:00-07:00',
      end: '2026-09-14T13:00:00-07:00',
    });

    const run1 = parseEvents(buildCalendar([first, second], NOW));
    const run2 = parseEvents(buildCalendar([first, second], new Date('2026-09-14T10:00:00Z')));
    const run3 = parseEvents(buildCalendar([second, first], new Date('2026-09-15T00:00:00Z')));

    const uidAlpha1 = run1[0].get('UID');
    const uidBeta1 = run1[1].get('UID');

    expect(uidAlpha1).toBeTruthy();
    expect(uidBeta1).toBeTruthy();
    expect(uidAlpha1).not.toBe(uidBeta1);
    expect(uidAlpha1).not.toMatch(/\s/);
    expect(uidBeta1).not.toMatch(/\s/);

    expect(run2[0].get('UID')).toBe(uidAlpha1);
    expect(run2[1].get('UID')).toBe(uidBeta1);
    expect(run3[0].get('UID')).toBe(uidBeta1);
    expect(run3[1].get('UID')).toBe(uidAlpha1);
  });

  it('escapes backslashes, commas, semicolons, and newlines in title text', () => {
    const ics = buildCalendar([
      makeAction({
        id: 'escaped-title',
        title: 'Coffee, tea; milk \\ sugar\nSecond line',
      }),
    ], NOW);

    const [event] = parseEvents(ics);
    expect(event.get('SUMMARY')).toBe('Coffee\\, tea\\; milk \\\\ sugar\\nSecond line');
  });

  it('prevents CRLF property injection in title text', () => {
    const ics = buildCalendar([
      makeAction({
        id: 'injected-title',
        title: 'Lunch\r\nLOCATION:Injected\r\nDESCRIPTION:Leaked',
      }),
    ], NOW);

    const [event] = parseEvents(ics);
    expect(event.get('SUMMARY')).toBe('Lunch\\nLOCATION:Injected\\nDESCRIPTION:Leaked');
    expect(event.has('LOCATION')).toBe(false);
    expect(event.has('DESCRIPTION')).toBe(false);
    expect(ics).not.toMatch(/(?<!\r)\n/);
    expect(ics).not.toMatch(/\r(?!\n)/);
  });

  it('folds long ASCII lines to at most 75 UTF-8 bytes and unfolds cleanly', () => {
    const longTitle = 'A'.repeat(200);
    const longId = 'action-id-' + 'x'.repeat(90);
    const ics = buildCalendar([makeAction({ id: longId, title: longTitle })], NOW);

    const lines = physicalLines(ics);
    expect(lines.some(line => /^[ \t]/.test(line))).toBe(true);
    for (const line of lines) {
      expect(utf8ByteLength(line)).toBeLessThanOrEqual(75);
    }

    const [event] = parseEvents(ics);
    expect(event.get('SUMMARY')).toBe(longTitle);
  });

  it('folds multi-byte UTF-8 titles without exceeding 75 bytes or splitting characters', () => {
    const titles = [
      // Boundary offsets around 75 bytes for 4-byte emoji (U+1F371, surrogate pair in UTF-16)
      'a'.repeat(64) + '🍱'.repeat(10),
      'a'.repeat(65) + '🍱'.repeat(10),
      'a'.repeat(66) + '🍱'.repeat(10),
      'a'.repeat(67) + '🍱'.repeat(10),
      // 2-byte and 3-byte UTF-8 characters spanning multiple continuation lines
      'Café — 昼食タイム 🍱 '.repeat(12).trim(),
    ];

    for (const [index, title] of titles.entries()) {
      const ics = buildCalendar([makeAction({ id: `utf8-${index}`, title })], NOW);
      const lines = physicalLines(ics);

      expect(lines.some(line => /^[ \t]/.test(line))).toBe(true);
      for (const line of lines) {
        expect(utf8ByteLength(line)).toBeLessThanOrEqual(75);
        expect(() => encodeURIComponent(line)).not.toThrow();
        expect(line).not.toContain('\uFFFD');
      }

      const [event] = parseEvents(ics);
      expect(event.get('SUMMARY')).toBe(title);
    }
  });

  it('folds lines after escaping when escapes expand byte length past 75 bytes', () => {
    const rawTitle = 'a,b;c\\'.repeat(12); // 72 bytes raw, 108 bytes after escaping
    const expectedEscaped = 'a\\,b\\;c\\\\'.repeat(12);
    const ics = buildCalendar([makeAction({ id: 'escape-fold', title: rawTitle })], NOW);

    const lines = physicalLines(ics);
    for (const line of lines) {
      expect(utf8ByteLength(line)).toBeLessThanOrEqual(75);
    }

    const [event] = parseEvents(ics);
    expect(event.get('SUMMARY')).toBe(expectedEscaped);
  });

  it('excludes action description and evidence identifiers from the exported calendar', () => {
    const secretDescription = 'CONFIDENTIAL_REASONING_88412: observed from personal cafe receipts';
    const evidenceIds = ['evidence-gmail-secret-101', 'evidence-cal-secret-202'];
    const ics = buildCalendar([
      makeAction({
        id: 'privacy-check',
        title: 'Morning coffee',
        description: secretDescription,
        evidenceIds,
      }),
    ], NOW);

    const unfolded = unfoldedLines(ics);
    expect(unfolded.some(line => /^DESCRIPTION[;:]/.test(line))).toBe(false);
    expect(ics).not.toContain(secretDescription);
    expect(unfolded.join('\n')).not.toContain(secretDescription);
    for (const evidenceId of evidenceIds) {
      expect(ics).not.toContain(evidenceId);
      expect(unfolded.join('\n')).not.toContain(evidenceId);
    }
  });

  it('rejects an empty actions list', () => {
    expect(() => buildCalendar([], NOW)).toThrow();
  });

  it('rejects an invalid now Date', () => {
    expect(() => buildCalendar([makeAction()], new Date('invalid'))).toThrow();
  });

  it.each([
    '',
    'not-a-date',
    '2026-02-30T10:00:00Z',
    '2026-09-14T25:00:00Z',
  ])('rejects invalid start or end date %j', badDate => {
    expect(() => buildCalendar([makeAction({ start: badDate })], NOW)).toThrow();
    expect(() => buildCalendar([makeAction({ end: badDate })], NOW)).toThrow();
    expect(() => buildCalendar([makeAction(), makeAction({ id: 'second-bad', start: badDate })], NOW)).toThrow();
  });

  it('rejects reversed and zero-duration action date ranges', () => {
    // Reversed in the same timezone
    expect(() => buildCalendar([
      makeAction({
        start: '2026-09-14T13:00:00Z',
        end: '2026-09-14T12:30:00Z',
      }),
    ], NOW)).toThrow();

    // Reversed across timezone offsets (17:00Z start > 16:30Z end)
    expect(() => buildCalendar([
      makeAction({
        start: '2026-09-14T10:00:00-07:00',
        end: '2026-09-14T16:30:00Z',
      }),
    ], NOW)).toThrow();

    // Zero-duration (same instant in same and different offsets)
    expect(() => buildCalendar([
      makeAction({
        start: '2026-09-14T12:00:00Z',
        end: '2026-09-14T12:00:00Z',
      }),
    ], NOW)).toThrow();

    expect(() => buildCalendar([
      makeAction({
        start: '2026-09-14T09:00:00-07:00',
        end: '2026-09-14T16:00:00Z',
      }),
    ], NOW)).toThrow();
  });
});
