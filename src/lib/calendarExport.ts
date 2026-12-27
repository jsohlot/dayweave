import { DateTime } from 'luxon';
import type { PlanAction } from '../types';

function timestamp(iso: string) {
  const date = DateTime.fromISO(iso, { setZone: true });
  if (!date.isValid || !/(Z|[+-]\d\d:\d\d)$/i.test(iso)) throw new Error('Invalid event time');
  return date.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'");
}

// RFC 5545 counts octets, including the leading space on continuation lines.
function fold(line: string) {
  const encoder = new TextEncoder();
  let result = '', length = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (length + size > 75) {
      result += '\r\n ';
      length = 1;
    }
    result += char;
    length += size;
  }
  return result;
}

export function buildCalendar(actions: PlanAction[], now: Date): string {
  if (!actions.length) throw new Error('Select at least one event');
  const stamp = timestamp(now.toISOString());
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dayweave//Plan//EN'];
  for (const action of actions) {
    const start = timestamp(action.start), end = timestamp(action.end);
    if (end <= start) throw new Error('Invalid event duration');
    const title = action.title.replace(/[\\;,]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');
    lines.push('BEGIN:VEVENT', 'UID:' + encodeURIComponent(action.id) + '@dayweave.local',
      'DTSTAMP:' + stamp, 'DTSTART:' + start, 'DTEND:' + end,
      'SUMMARY:' + title, 'END:VEVENT');
  }
  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
