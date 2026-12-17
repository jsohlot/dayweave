// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { RecoveryDemo } from './RecoveryDemo';
import { createRecoveryScenario } from './scenario';

beforeEach(async () => {
  const { webcrypto } = await vi.importActual<{ webcrypto: Crypto }>('node:crypto');
  vi.stubGlobal('crypto', webcrypto);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('retries logging for the same event without creating another Calendar event', async () => {
  const scenario = createRecoveryScenario();
  expect(scenario.counts()).toEqual({ events: 0, rows: 0, calendarAttempts: 0, appendAttempts: 0 });

  const approved = await scenario.applyApprovedAction();
  expect(approved).toMatchObject({ status: 'created', logged: false });
  expect(approved.eventId).toBeTruthy();
  expect(scenario.counts()).toEqual({ events: 1, rows: 0, calendarAttempts: 1, appendAttempts: 1 });

  const retried = await scenario.applyApprovedAction();
  expect(retried).toMatchObject({ status: 'already_exists', logged: true, eventId: approved.eventId });
  expect(scenario.counts()).toEqual({ events: 1, rows: 1, calendarAttempts: 1, appendAttempts: 2 });
});

it('preserves only the previous run while resetting live counts without using storage or fetch', async () => {
  const realFetch = vi.fn().mockRejectedValue(new Error('The demo cannot use browser fetch'));
  vi.stubGlobal('fetch', realFetch);
  const storage = [
    vi.spyOn(Storage.prototype, 'getItem'),
    vi.spyOn(Storage.prototype, 'setItem'),
    vi.spyOn(Storage.prototype, 'removeItem'),
  ];

  render(<RecoveryDemo />);
  const results = within(screen.getByRole('region', { name: 'What saved' }));
  const counts = () => results.getAllByRole('definition').map(item => item.textContent);
  expect(screen.getByText('Lunch break')).toBeTruthy();
  expect(screen.getByText('Sample primary calendar')).toBeTruthy();
  expect(counts()).toEqual(['0', '0']);
  expect(screen.queryByRole('region', { name: 'Previous run' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Approve sample event' }));
  expect(await results.findByText('Calendar saved. Sheets returned 503.')).toBeTruthy();
  expect(results.getByRole('status').textContent).toContain('Retry');
  expect(counts()).toEqual(['1', '0']);

  fireEvent.click(screen.getByRole('button', { name: 'Retry Sheets log' }));
  expect(await results.findByText('Recovered with no duplicate event')).toBeTruthy();
  expect(counts()).toEqual(['1', '1']);

  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  expect(results.getByRole('status').textContent).toContain('Ready for your approval');
  expect(counts()).toEqual(['0', '0']);
  const history = within(screen.getByRole('region', { name: 'Previous run' }));
  const [approval, retry] = history.getAllByRole('listitem').map(item => within(item));
  expect(approval.getByRole('heading', { name: 'Approval' })).toBeTruthy();
  expect(approval.getByText('Calendar saved. Sheets returned 503.')).toBeTruthy();
  expect(approval.getAllByRole('definition').map(item => item.textContent)).toEqual(['1', '0']);
  expect(retry.getByRole('heading', { name: 'Retry' })).toBeTruthy();
  expect(retry.getByText('Recovered with no duplicate event')).toBeTruthy();
  expect(retry.getAllByRole('definition').map(item => item.textContent)).toEqual(['1', '1']);

  fireEvent.click(screen.getByRole('button', { name: 'Approve sample event' }));
  expect(await results.findByText('Calendar saved. Sheets returned 503.')).toBeTruthy();
  expect(counts()).toEqual(['1', '0']);
  expect(history.getByText('Recovered with no duplicate event')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  expect(counts()).toEqual(['0', '0']);
  expect(history.getAllByRole('heading').map(item => item.textContent)).toEqual(['Previous run', 'Approval']);
  expect(history.getByText('Calendar saved. Sheets returned 503.')).toBeTruthy();
  expect(history.getAllByRole('definition').map(item => item.textContent)).toEqual(['1', '0']);
  expect(realFetch).not.toHaveBeenCalled();
  storage.forEach(spy => expect(spy).not.toHaveBeenCalled());
});
