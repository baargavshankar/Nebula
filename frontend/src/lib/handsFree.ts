export type AutoStartMicInput = {
  autoListen: boolean;
  tourOpen: boolean;
  onPhone: boolean;
  alreadyAttempted: boolean;
  micActive: boolean;
};

/**
 * Decide whether Nebula should start listening on its own (hands-free).
 * Phones included: on Android standalone the caller uses the phone's own
 * recognizer loop, so "Hey Nebula" works with the app open and no tap.
 * (It still cannot listen with the screen off / app closed — Android does
 * not allow that for a sideloaded app.) `alreadyAttempted` makes a manual
 * mute/stop stick for the rest of the session.
 */
export function shouldAutoStartMic({
  autoListen,
  tourOpen,
  alreadyAttempted,
  micActive,
}: AutoStartMicInput): boolean {
  if (!autoListen) return false;
  if (tourOpen || alreadyAttempted || micActive) return false;
  return true;
}

/** Standby hint shown in the empty transcript area. */
export function transcriptStandbyHint(autoListen: boolean, wakeWord: boolean): string {
  if (autoListen) {
    return wakeWord
      ? 'Listening — say “Hey Nebula”, then speak. You can also tap the brain or type below.'
      : 'Hands-free is on — speak anytime. You can also tap the brain or type below.';
  }
  return 'Tap the brain to talk, or turn on Hands-free in Settings to say “Hey Nebula”.';
}
