import { beforeEach, expect, it, vi } from 'vitest';

const phone = vi.hoisted(() => ({ calls: [] as object[], state: 'ready' }));
vi.mock('@tauri-apps/api/core', () => ({
  invoke: async (c: string, a?: object) => {
    phone.calls.push({ c, a });
    if (c.endsWith('clear')) return { state: phone.state, cleared: 2, couldNotClear: 1 };
  },
}));
import { clearNotifications, parseClearCommand, sourceOfPackage } from './messageBrief';

beforeEach(() => Object.assign(phone, { calls: [], state: 'ready' }));

it('knows WhatsApp and Gmail packages, and no lookalikes', () => {
  expect(sourceOfPackage('com.whatsapp')).toBe('whatsapp');
  expect(sourceOfPackage('com.whatsapp.w4b')).toBe('whatsapp');
  expect(sourceOfPackage('com.google.android.gm')).toBe('gmail');
  expect(sourceOfPackage('com.google.android.gm.lite')).toBe('gmail');
  expect(sourceOfPackage('com.whatsapp.fake')).toBe('other');
});

it('matches the spoken clear phrases to a scope', () => {
  expect(parseClearCommand('clear notifications')).toBe('all');
  expect(parseClearCommand('clear whatsapp notifications')).toBe('whatsapp');
  expect(parseClearCommand('clear mail notifications')).toBe('gmail');
  expect(parseClearCommand('read my notifications')).toBeNull();
});

it('asks before clearing all, then clears through notification access', async () => {
  expect(await clearNotifications('all')).toEqual({ ok: false, needsConfirmation: true, prompt: 'Clear all notifications? Say yes or no.' });
  expect(phone.calls).toEqual([]);
  expect(await clearNotifications('all', { confirmed: true })).toEqual({ ok: true, cleared: 2, couldNotClear: 1 });
  expect(await clearNotifications('whatsapp')).toEqual({ ok: true, cleared: 2, couldNotClear: 1 });
  expect(phone.calls).toEqual([
    { c: 'plugin:ultronnotice|clear', a: { scope: 'all', confirmed: true } },
    { c: 'plugin:ultronnotice|clear', a: { scope: 'whatsapp', confirmed: false } },
  ]);
});

it('never pretends it cleared without notification access', async () => {
  phone.state = 'off';
  const got = await clearNotifications('gmail');
  expect(got).toMatchObject({ ok: false });
  expect('reason' in got && got.reason).toContain('notification access');
  expect(phone.calls.map((x) => (x as { c: string }).c)).toEqual(['plugin:ultronnotice|clear', 'plugin:ultronnotice|allow']);
});
