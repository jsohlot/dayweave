// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ApprovalDialog } from './ApprovalDialog';
import type { DayPlan, PlanAction } from '../types';

const lunch: PlanAction = { id: 'lunch', kind: 'lunch', title: 'Lunch break', selected: false,
  start: '2026-12-27T12:00:00+10:30', end: '2026-12-27T12:30:00+10:30', description: 'Private', evidenceIds: [] };
const plan: DayPlan = { id: 'plan', date: '2026-12-27', timeZone: 'Australia/Adelaide', mode: 'demo',
  actions: [lunch, { ...lunch, id: 'other', title: 'Other event', selected: true }],
  headline: '', summary: '', generatedAt: lunch.start, cards: [], evidence: [], events: [], trace: [], warnings: [], aiUsed: false };

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

it('downloads only reviewed actions without confirming or closing', () => {
  vi.useFakeTimers();
  const confirm = vi.fn(), cancel = vi.fn(), revoke = vi.fn();
  const create = vi.fn(() => 'blob:calendar');
  vi.stubGlobal('URL', class extends URL { static createObjectURL = create; static revokeObjectURL = revoke; });
  const file = vi.spyOn(globalThis, 'Blob');
  let filename = '';
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function(this: HTMLAnchorElement) {
    filename = this.download;
  });
  render(<ApprovalDialog plan={plan} actionIds={['lunch']} busy={false} onConfirm={confirm} onCancel={cancel}/>);
  fireEvent.click(screen.getByRole('button', { name: /Download demo calendar/ }));
  expect(filename).toBe('dayweave-demo-2026-12-27.ics');
  const data = file.mock.calls[0][0]?.[0];
  expect(data).toContain('SUMMARY:Lunch break');
  expect(data).not.toContain('Other event');
  expect(confirm).not.toHaveBeenCalled();
  expect(cancel).not.toHaveBeenCalled();
  vi.runAllTimers();
  expect(revoke).toHaveBeenCalledWith('blob:calendar');
});

it('disables export during an existing write or with no selection', () => {
  const props = { plan, onConfirm: vi.fn(), onCancel: vi.fn() };
  const view = render(<ApprovalDialog {...props} actionIds={['lunch']} busy/>);
  const button = screen.getByRole('button', { name: /Download/ }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  view.rerender(<ApprovalDialog {...props} actionIds={[]} busy={false}/>);
  expect(button.disabled).toBe(true);
});
