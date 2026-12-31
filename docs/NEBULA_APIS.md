# Nebula free automation APIs

Baargav said "add all" (2026-12-31) for the free APIs below. Paid calling
services (Bland / Vapi / Twilio) are **excluded** — Baargav declined those.

> **Golden rule: never commit keys.** No API key, OAuth token, or secret ever
> goes into this repo, a commit, an issue, or chat. Keys live only in
> Nebula's on-device settings (masked fields, see
> `frontend/src/lib/apiSettings.ts`) entered by Baargav himself.
>
> Free limits change often. Every limit below is a note to **verify on the
> provider's own page before relying on it**, not a promise.

## Brain (AI models)

| API | Purpose in Nebula | Key needed? | Where Baargav gets it | Settings field |
|---|---|---|---|---|
| Google Gemini | Main brain: chat, summaries, briefing text | Yes, free key | Google AI Studio (aistudio.google.com) → Get API key | `geminiApiKey` |
| OpenRouter | Backup brain, free models when Gemini quota ends | Yes, free key | openrouter.ai → Keys | `openRouterApiKey` |
| Groq | Fast backup brain / speech-to-text options | Yes, free key | console.groq.com → API Keys | `groqApiKey` |

Free-tier notes (verify): all three have free tiers with per-minute/per-day
rate limits and model availability that changes; Nebula should fall back
Gemini → OpenRouter → Groq and say plainly when a quota is exhausted, never
silently switch to a paid plan. No card should be added without Baargav's
explicit choice.

## Mail and calendar (Baargav's own Google account)

| API | Purpose in Nebula | Key needed? | Where Baargav gets it | Settings field |
|---|---|---|---|---|
| Gmail API | New-mail briefing: sender, subject, short summary | No key — Google OAuth sign-in by Baargav, read-only scope first | Google Cloud Console → enable Gmail API → OAuth consent/client | `gmailConnected` (OAuth, no key stored in repo) |
| Google Calendar API | Today's events in briefings, voice reminders | No key — same Google OAuth, calendar read scope first | Google Cloud Console → enable Calendar API | `calendarConnected` |

Notes: OAuth tokens stay on-device in secure storage, never in the repo.
Start read-only; sending mail / creating events only if Baargav asks later,
with confirmation before each send.

## News and weather (no key)

| API | Purpose in Nebula | Key needed? | Where | Settings field |
|---|---|---|---|---|
| Free AI news RSS feeds | Morning briefing: AI around the world, on demand | No | Public RSS feeds (choose reputable AI/tech sources; verify each feed URL) | `aiNewsFeeds` (list of feed URLs) |
| Open-Meteo | Weather in briefings | No key | open-meteo.com (free, no signup) | `weatherCity` |

Notes (verify): RSS feeds are free but can move/break — Nebula must handle a
dead feed gracefully and cite the source. Open-Meteo free use has fair-use
limits; verify current terms.

## Voice

| API | Purpose in Nebula | Key needed? | Where Baargav gets it | Settings field |
|---|---|---|---|---|
| Phone speech (Android TTS + speech recognition) | Default voice in/out, free, on-device | No | Built into Android | `voiceProvider: "phone"` |
| ElevenLabs free tier | Nicer Nebula voice (optional) | Yes, free key | elevenlabs.io → Profile → API key | `elevenLabsApiKey`, `elevenLabsVoiceId` |

Notes (verify): ElevenLabs free tier has a small monthly character quota;
when it runs out Nebula falls back to phone speech and says so. Never pay
without Baargav's explicit choice.

## Phone automation (Android permissions, not APIs)

| Capability | Purpose in Nebula | Permission Baargav grants | Settings field |
|---|---|---|---|
| Notification access (`NotificationListenerService`) | WhatsApp + Gmail notification briefing; clear notifications | Android notification access for Nebula | `notificationAccess` |
| Accessibility (Pilot) | Tap/type in apps on Baargav's command | Android Accessibility — **not on day one**, only when he trusts it | `pilotEnabled` |
| Alarms / notifications | Voice reminders firing on time | Exact-alarm + notification permission | `remindersEnabled` |

## WhatsApp

There is **no official personal WhatsApp API** for reading Baargav's own
messages. Nebula reads WhatsApp only via Android notification access
(sender + message preview from the notification), with his permission.
Unofficial WhatsApp automation libraries risk his number being banned and
are **not** used.

## Excluded (paid, declined)

- Bland AI, Vapi, Twilio and other cloud calling: real phone-call briefings
  and call-answering. Baargav declined on 2026-12-31. Free on-phone voice
  briefing instead. Revisit only if he explicitly chooses to pay.

## Status

Design/settings stub only (`frontend/src/lib/apiSettings.ts`). Nothing here
is wired yet: no keys collected, no OAuth connected, no feeds fetched.
Wiring order suggestion: Gemini key → AI news RSS + Open-Meteo (no key) →
Gmail/Calendar OAuth → notification access → ElevenLabs (optional).
