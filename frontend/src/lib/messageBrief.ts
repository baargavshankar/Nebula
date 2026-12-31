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
};

export const DEFAULT_MESSAGE_BRIEF: MessageBriefSettings = {
  whatsapp: { enabled: true },
  gmail: { enabled: true, connected: false },
  speakOnArrival: true,
  includeInDailyBrief: true,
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
