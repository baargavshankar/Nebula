// Nebula free automation API settings — design stub only.
//
// Baargav said "add all" (2026-12-31) for the free APIs documented in
// docs/NEBULA_APIS.md. Paid calling (Bland/Vapi/Twilio) is excluded.
//
// GOLDEN RULE: keys are entered by Baargav himself into Nebula's on-device
// settings, shown masked, stored only on-device. A key must NEVER be
// committed to this repo, pasted in chat, or logged. Defaults below are
// empty on purpose. Nothing here calls any API yet.

export type BrainProvider = 'gemini' | 'openrouter' | 'nvidia' | 'groq';
export type VoiceProvider = 'phone' | 'elevenlabs';

export interface ApiSettings {
  // Brain — free keys, masked in UI. Fallback order: Gemini -> OpenRouter -> NVIDIA.
  brainProviderOrder: BrainProvider[];
  geminiApiKey: string;
  openRouterApiKey: string;
  groqApiKey: string;
  nvidiaApiKey: string;

  // Mail/calendar — Baargav's own Google OAuth (read-only first).
  // No key fields: OAuth tokens live in on-device secure storage only.
  gmailConnected: boolean;
  calendarConnected: boolean;

  // News/weather — no key needed.
  aiNewsFeeds: string[]; // public RSS feed URLs, verified before use
  weatherCity: string; // Open-Meteo, no key

  // Voice — phone speech by default; ElevenLabs free tier optional.
  voiceProvider: VoiceProvider;
  elevenLabsApiKey: string;
  elevenLabsVoiceId: string;

  // Phone automation — Android permissions Baargav grants himself.
  notificationAccess: boolean; // WhatsApp/Gmail notifications, clear notifications
  pilotEnabled: boolean; // Accessibility; NOT on day one
  remindersEnabled: boolean; // exact alarms + notifications
}

export const DEFAULT_API_SETTINGS: ApiSettings = {
  brainProviderOrder: ['gemini', 'openrouter', 'nvidia'],
  geminiApiKey: '',
  openRouterApiKey: '',
  groqApiKey: '',
  nvidiaApiKey: '',
  gmailConnected: false,
  calendarConnected: false,
  aiNewsFeeds: [],
  weatherCity: '',
  voiceProvider: 'phone',
  elevenLabsApiKey: '',
  elevenLabsVoiceId: '',
  notificationAccess: false,
  pilotEnabled: false,
  remindersEnabled: false,
};

/** Mask a key for display: never show more than the last 4 characters. */
export function maskKey(key: string): string {
  if (!key) return '';
  return key.length <= 4 ? '••••' : `••••${key.slice(-4)}`;
}

/** Which brain providers have a key entered (names only, never key values). */
export function configuredBrainProviders(settings: ApiSettings): BrainProvider[] {
  const keys: Record<BrainProvider, string> = {
    gemini: settings.geminiApiKey,
    openrouter: settings.openRouterApiKey,
    groq: settings.groqApiKey,
    nvidia: settings.nvidiaApiKey,
  };
  return settings.brainProviderOrder.filter((p) => keys[p].trim().length > 0);
}
