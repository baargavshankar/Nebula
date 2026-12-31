/**
 * Nebula morning briefing — design/stub (Baargav asked, 2026-12-31).
 *
 * ON-DEMAND ONLY (Baargav's correction, 2026-12-31): whenever he asks
 * "Nebula, morning briefing", she answers then. No fixed time, no schedule.
 * Core content: AI news/trends around the world only (Baargav correction 2). Not general world news, no CSK. Weather/calendar/
 * WhatsApp+Gmail summary are optional topics, off by default.
 *
 * NOT wired yet: this module only holds settings, topic parsing and the
 * spoken-brief formatter. Real data needs, per topic:
 *  - weather: a free no-key weather API (e.g. Open-Meteo) for Baargav's city.
 *  - calendar: his own Google Calendar via OAuth read-only (he signs in
 *    himself; no password/token in code), or on-device calendar permission.
 *  - AI world news: public headlines (RSS/search) on AI news/trends
 *    around the world, source named; headline + gist only, no copying.
 *  - messages: the WhatsApp-notification + Gmail summary from messageBrief.ts.
 * No scheduling/alarm is wanted for the briefing.
 */

export type BriefTopic = 'aiNews' | 'weather' | 'calendar' | 'messages';

export type MorningBriefSettings = {
  enabled: boolean;
  // No time/schedule: on-demand only, whenever Baargav asks.
  /** City for weather; empty = ask / use device location with permission. */
  city: string;
  topics: Record<BriefTopic, boolean>;
  /** Speak aloud (true) or only show a notification (false). */
  speakAloud: boolean;
};

export const DEFAULT_MORNING_BRIEF_SETTINGS: MorningBriefSettings = {
  enabled: true,
  city: '',
  topics: { aiNews: true, weather: false, calendar: false, messages: false },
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
  aiNews?: string[]; // AI-around-the-world headline gists, source named by caller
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
  if (settings.topics.aiNews && parts.aiNews?.length) lines.push(`AI around the world: ${parts.aiNews.join(' ')}`);
  if (settings.topics.messages && parts.messages) lines.push(parts.messages);
  if (lines.length === 1) {
    lines.push('I could not fetch AI news yet — it is not connected.');
  }
  return lines.join(' ');
}
