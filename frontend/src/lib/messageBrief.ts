/**
 * Nebula message briefings — first implementation stub (no credentials).
 *
 * Baargav wants BOTH sources:
 *  - WhatsApp: read from Android notifications on his own phone, with his
 *    notification-access permission. There is no official API for personal
 *    WhatsApp chats; unofficial automation risks a ban and is not used.
 *    The existing NoticeService (NotificationListenerService) already
 *    supplies these notifications; this module only classifies + summarises.
 *  - Gmail: official Google OAuth, read-only scope, Baargav signs in himself.
 *    No password or token is stored in code. The OAuth flow itself is NOT
 *    wired yet — `gmail` settings below are a placeholder for the settings
 *    screen, and `connectGmail` intentionally does nothing but explain.
 *
 * Summary shape Baargav asked for: who sent it, from where, short description.
 * Login codes / banking notifications must never be read aloud — the caller
 * keeps the existing NoticeRules/PilotRules filtering before using this.
 *
 * Also planned (Baargav said yes, 2026-12-31): "Nebula, clear
 * notifications" — clear all, or only WhatsApp, or only Gmail. Design/stub
 * at the bottom of this file; NOT wired to Android yet.
 */

export type BriefSource = 'whatsapp' | 'gmail' | 'other';

export type IncomingMessage = {
  source: BriefSource;
  /** Who sent it, e.g. a contact name or mail sender. */
  sender: string;
  /** Where it came from, e.g. "WhatsApp" or the mail account/label. */
  from: string;
  /** Short description: message preview or mail subject + gist. */
  preview: string;
  ts: number;
};

export type MessageBriefSettings = {
  whatsapp: { enabled: boolean }; // uses Android notification access
  gmail: { enabled: boolean; connected: boolean }; // OAuth, read-only; not connected yet
  /** Speak the summary aloud when a new message arrives. */
  speakOnArrival: boolean;
  /** Also include both sources in the scheduled morning/evening brief. */
  includeInDailyBrief: boolean;
  /** "Clear notifications" voice command settings (see stub below). */
  clearNotifications?: ClearNotificationsSettings;
};

export const DEFAULT_MESSAGE_BRIEF: MessageBriefSettings = {
  whatsapp: { enabled: true },
  gmail: { enabled: true, connected: false },
  speakOnArrival: true,
  includeInDailyBrief: true,
  clearNotifications: { confirmBeforeClearAll: true },
};

const WHATSAPP_PACKAGES = new Set(['com.whatsapp', 'com.whatsapp.w4b']);
const GMAIL_PACKAGES = new Set(['com.google.android.gm']);

/** Classify an Android notification by its app package name. */
export function sourceOfPackage(packageName: string): BriefSource {
  if (WHATSAPP_PACKAGES.has(packageName)) return 'whatsapp';
  if (GMAIL_PACKAGES.has(packageName)) return 'gmail';
  return 'other';
}

const clip = (s: string, max = 90) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/** One spoken line: "Ravi, on WhatsApp: running 10 minutes late." */
export function summariseOne(m: IncomingMessage): string {
  const where = m.source === 'whatsapp' ? 'on WhatsApp' : m.source === 'gmail' ? 'by Gmail' : `from ${m.from}`;
  return `${m.sender}, ${where}: ${clip(m.preview)}`;
}

/** Spoken briefing for a batch, both sources together, newest first. */
export function summariseBrief(messages: IncomingMessage[], settings = DEFAULT_MESSAGE_BRIEF): string {
  const wanted = messages
    .filter((m) => (m.source === 'whatsapp' ? settings.whatsapp.enabled : m.source === 'gmail' ? settings.gmail.enabled : false))
    .sort((a, b) => b.ts - a.ts);
  if (!wanted.length) return 'No new WhatsApp messages or Gmail mail.';
  const wa = wanted.filter((m) => m.source === 'whatsapp').length;
  const gm = wanted.length - wa;
  const head = `You have ${wa} new WhatsApp message${wa === 1 ? '' : 's'} and ${gm} new Gmail mail${gm === 1 ? '' : 's'}.`;
  return [head, ...wanted.slice(0, 5).map(summariseOne)].join(' ');
}

/**
 * Placeholder until the OAuth flow is built. Never collect a Gmail password;
 * Baargav will sign in through Google's own screen with a read-only scope.
 */
export function connectGmail(): { ok: false; reason: string } {
  return { ok: false, reason: 'Gmail connection is not wired yet. It will use Google sign-in (read-only), never a password.' };
}

/**
 * "Nebula, clear notifications" — design/stub (Baargav said yes 2026-12-31).
 *
 * Voice phrases (after the "Nebula" wake word):
 *  - "clear notifications" / "clear all notifications"  -> scope 'all'
 *  - "clear WhatsApp notifications"                     -> scope 'whatsapp'
 *  - "clear Gmail notifications" / "clear mail notifications" -> 'gmail'
 *
 * How it will work on Android (not wired yet):
 *  - Needs the same notification-access permission as the briefings above:
 *    Baargav grants it himself in Android Settings > Notification access
 *    for Nebula's NoticeService (NotificationListenerService). Without it,
 *    Nebula must say so and offer to open that settings screen — never
 *    pretend it cleared anything.
 *  - scope 'all': NoticeService.cancelAllNotifications().
 *  - scope 'whatsapp' / 'gmail': iterate
 *    NoticeService.getActiveNotifications(), keep only keys whose package
 *    matches sourceOfPackage() above, then cancelNotification(key) each.
 *    The frontend will call this through a Tauri command; that native
 *    bridge does not exist yet, so clearNotifications() below is a safe
 *    no-op stub that only reports what it WOULD do.
 *  - Honest limit: some notifications cannot be dismissed by any app —
 *    ongoing/foreground-service notifications (calls in progress, music
 *    playing, downloads, VPN, etc.) and a few system ones stay. Nebula
 *    should report "cleared N, M could not be cleared" instead of
 *    claiming the shade is empty.
 *  - Clearing a notification does NOT delete the WhatsApp message or the
 *    Gmail mail itself; it only removes it from the notification shade.
 *
 * Safety:
 *  - Clearing is destructive to the shade (no undo), and a misheard wake
 *    word could wipe notifications Baargav still needs. Default:
 *    confirmBeforeClearAll = true — for scope 'all' Nebula asks once
 *    ("Clear all notifications? Say yes or no") and only clears on yes.
 *    Baargav can turn the confirmation off in settings once he trusts it.
 *    Scoped clears (WhatsApp-only / Gmail-only) do not ask, since the
 *    phrase already names exactly what goes.
 *  - Never auto-clear on a schedule or on arrival unless Baargav
 *    explicitly enables such a setting later; voice command only.
 */

export type ClearScope = 'all' | 'whatsapp' | 'gmail';

export type ClearNotificationsSettings = {
  /** Ask once before clearing ALL notifications. Default true (see above). */
  confirmBeforeClearAll: boolean;
};

export const DEFAULT_CLEAR_NOTIFICATIONS: ClearNotificationsSettings = {
  confirmBeforeClearAll: true,
};

/** Spoken phrases mapped to scope, for the voice-command router. */
export const CLEAR_NOTIFICATION_PHRASES: Record<ClearScope, string[]> = {
  all: ['clear notifications', 'clear all notifications', 'clear my notifications'],
  whatsapp: ['clear whatsapp notifications', 'clear whatsapp'],
  gmail: ['clear gmail notifications', 'clear mail notifications', 'clear gmail'],
};

/** Match a heard phrase (wake word already stripped) to a clear scope. */
export function parseClearCommand(heard: string): ClearScope | null {
  const t = heard.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  for (const scope of ['whatsapp', 'gmail', 'all'] as ClearScope[]) {
    if (CLEAR_NOTIFICATION_PHRASES[scope].some((p) => t === p || t.endsWith(p))) return scope;
  }
  return null;
}

export type ClearResult =
  | { ok: false; needsConfirmation: true; prompt: string }
  | { ok: false; reason: string }
  | { ok: true; cleared: number; couldNotClear: number };

/**
 * Stub until the native Tauri/NoticeService bridge is built. It never
 * clears anything; it only enforces the confirmation rule and explains.
 * When wired, replace the final return with the native call described
 * above and report the real cleared/couldNotClear counts.
 */
export function clearNotifications(
  scope: ClearScope,
  opts: { confirmed?: boolean; settings?: ClearNotificationsSettings } = {},
): ClearResult {
  const settings = opts.settings ?? DEFAULT_CLEAR_NOTIFICATIONS;
  if (scope === 'all' && settings.confirmBeforeClearAll && !opts.confirmed) {
    return { ok: false, needsConfirmation: true, prompt: 'Clear all notifications? Say yes or no.' };
  }
  return {
    ok: false,
    reason:
      'Clearing notifications is not wired yet. It will use Android notification access ' +
      '(NoticeService cancelAllNotifications / cancelNotification) once Baargav grants it; ' +
      'ongoing notifications like calls or music cannot be dismissed.',
  };
}
