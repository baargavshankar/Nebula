import { describe, expect, it } from 'vitest';

import { shouldAutoStartMic, transcriptStandbyHint } from './handsFree';

describe('shouldAutoStartMic', () => {
  const ready = {
    autoListen: true,
    tourOpen: false,
    onPhone: false,
    alreadyAttempted: false,
    micActive: false,
  };

  it('starts the mic when hands-free is enabled and nothing blocks it', () => {
    expect(shouldAutoStartMic(ready)).toBe(true);
  });

  it('stays off when hands-free is disabled', () => {
    expect(shouldAutoStartMic({ ...ready, autoListen: false })).toBe(false);
  });

  it('waits until the onboarding tour is closed', () => {
    expect(shouldAutoStartMic({ ...ready, tourOpen: true })).toBe(false);
  });

  it('auto-starts on the phone too, so "Hey Nebula" works hands-free', () => {
    expect(shouldAutoStartMic({ ...ready, onPhone: true })).toBe(true);
  });

  it('does not re-start after the user already stopped it this session', () => {
    expect(shouldAutoStartMic({ ...ready, alreadyAttempted: true })).toBe(false);
  });

  it('skips when the microphone is already active', () => {
    expect(shouldAutoStartMic({ ...ready, micActive: true })).toBe(false);
  });
});

describe('transcriptStandbyHint', () => {
  it('explains tap-to-talk and Hands-free when hands-free is off', () => {
    const hint = transcriptStandbyHint(false, false);
    expect(hint).toContain('Tap the brain');
    expect(hint).toContain('Hands-free');
    expect(hint).toContain('Hey Nebula');
  });

  it('tells the user they can speak anytime when hands-free is on without wake word', () => {
    const hint = transcriptStandbyHint(true, false);
    expect(hint).toContain('Hands-free is on');
    expect(hint).toContain('speak anytime');
  });

  it('reminds the user to say Hey Nebula when wake word is also enabled', () => {
    const hint = transcriptStandbyHint(true, true);
    expect(hint).toContain('Listening');
    expect(hint).toContain('Hey Nebula');
  });
});
