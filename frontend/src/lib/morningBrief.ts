/**
 * Nebula morning briefing — design/stub (Baargav asked, 2026-12-31).
 *
 * "Nebula, good morning" / "Nebula, morning briefing" -> one spoken brief:
 * weather, today's calendar, CSK news, and the WhatsApp + Gmail summary
 * (see messageBrief.ts). Configurable time and topics; free sources only.
 *
 * NOT wired yet: this module only holds settings, topic parsing and the
 * spoken-brief formatter. Real data needs, per topic:
 *  - weather: a free no-key weather API (e.g. Open-Meteo) for Baargav's city.
 *  - calendar: his own Google Calendar via OAuth read-only (he signs in
 *    himself; no password/token in code), or on-device calendar permission.
 *  - CSK news: public news headlines (RSS/search) filtered to CSK/Dhoni,
 *    with source named; no copied articles, headlines + one-line gist only.
 *  - messages: the WhatsApp-notification + Gmail summary from messageBrief.ts.
 * Scheduling the spoken brief needs an Android exact-alarm/foreground
 * trigger (same native bridge family as reminders.ts) and must respect
 * Do Not Disturb / silent mode — never blast audio uninvited at night.
 */

export type BriefTopic = 'weather' | 'calendar' | 'csk' | 'messages';

export type MorningBriefSettings = {
  enabled: boolean;
  /** Local time "HH:MM" (24h) to speak the brief; Baargav can change it. */
  time: string;
  /** City for weather; empty = ask / use device location with permission. */
  city: string;
  topics: Record<BriefTopic, boolean>;
  /** Speak aloud (true) or only show a notification (false). */
  speakAloud: boolean;
};

export const DEFAULT_MORNING_BRIEF_SETTINGS: MorningBriefSettings = {
  enabled: true,
  time: '07:30',
  city: '',
  topics: { weather: true, calendar: true, csk: true, messages: true },
  speakAloud: true,
};

export const MORNING_BRIEF_PHRASES = [
  'good morning',
  'morning briefing',
  'morning brief',
  'what is my day like',
  "what's my day like",
  'brief me',
] as const;

/** True if the utterance (after the wake word) asks for the morning brief. */
export function isMorningBriefCommand(utterance: string): boolean {
  const text = utterance.toLowerCase().replace(/[?.!,]/g, ' ').replace(/\s+/g, ' ').trim();
  return MORNING_BRIEF_PHRASES.some((p) => text === p || text.startsWith(`${p} `) || text.endsWith(` ${p}`));
}

export type MorningBriefParts = {
  greetingName?: string;
  weather?: string; // e.g. "Chennai, 29 degrees, light rain by evening"
  calendar?: string[]; // e.g. ["10 AM team call", "6 PM gym"]
  csk?: string[]; // headline gists, source named by the caller
  messages?: string; // already-formatted WhatsApp+Gmail summary
};

/**
 * Format the spoken brief from whatever parts are available. Missing topics
 * are skipped silently (never invent weather/news); if nothing is available
 * Nebula says so honestly instead of making things up.
 */
export function formatMorningBrief(parts: MorningBriefParts, settings: MorningBriefSettings): string {
  const lines: string[] = [`Good morning${parts.greetingName ? `, ${parts.greetingName}` : ''}.`];
  if (settings.topics.weather && parts.weather) lines.push(`Weather: ${parts.weather}.`);
  if (settings.topics.calendar && parts.calendar?.length) {
    lines.push(`Today: ${parts.calendar.join('; ')}.`);
  } else if (settings.topics.calendar && parts.calendar) {
    lines.push('Nothing on your calendar today.');
  }
  if (settings.topics.csk && parts.csk?.length) lines.push(`CSK: ${parts.csk.join(' ')}`);
  if (settings.topics.messages && parts.messages) lines.push(parts.messages);
  if (lines.length === 1) {
    lines.push('I could not fetch your briefing yet — weather, calendar, CSK news and messages are not connected.');
  }
  return lines.join(' ');
}
