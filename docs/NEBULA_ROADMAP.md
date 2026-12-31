# Nebula roadmap

Nebula is Baargav's fork of OpenUltron (Apache-2.0; see LICENSE and NOTICE).
This file records planned features and their real limits, so nothing is
promised that the platforms do not allow.

## Done in the rebrand pass

- App name: **Nebula** (Android label, window title, web title, HUD brand).
- Visual: a glowing **steel-blue human brain** (`#4db8e8` glow, deep-blue
  shadows, violet `#7a5cff` synapse links, silver `#d7e6f2` highlights;
  two hemispheres, longitudinal fissure,
  folded gyri-like surface, synapse sparks) instead of the red orb. It pulses
  and fires more synapses with voice loudness while listening/speaking.
- Wake word: **"Nebula"** (the old "Ultron" still works as a fallback).
- Not yet changed: Android package ID (`com.ultron.phone`), internal code
  names, and the binary app icon. Changing the package ID makes Android treat
  Nebula as a brand-new app (fresh install, no shared data with Ultron), so it
  is a deliberate next step before the first public APK release.

## Planned: message briefings (WhatsApp + Gmail — BOTH, Baargav's choice)

Baargav chose **both** sources together, not one first. First stub added in `frontend/src/lib/messageBrief.ts`: classifies WhatsApp/Gmail notifications, formats the spoken summary (who, from where, short description), holds settings for both sources, and a Gmail connect placeholder that explains the OAuth route. It connects nothing and holds no credentials. The Android notification listener it builds on already exists upstream (`NoticeService`).

Goal: Nebula checks new messages/mail and informs Baargav with a short spoken
summary — who sent it, from where, and a one-line description.

### Gmail — feasible, official route

- Sign in with Baargav's own Google account via Google OAuth, **read-only**
  Gmail scope. No password is ever stored in code or in the repo.
- Nebula periodically checks for new mail (or on demand: "any new mail?"),
  then summarises sender + subject + one-line gist, spoken aloud and shown
  as a notification.
- Limits: Google may require app verification for sensitive Gmail scopes if
  Nebula is distributed to other people; for Baargav's own account in testing
  mode it works without that. Free quota is ample for personal use.

### WhatsApp — honest limits

- There is **no official API to read a personal WhatsApp account's chats**.
  Unofficial automation libraries risk the number being banned, so Nebula
  will not use them.
- Realistic option on Android: **notification access** — with Baargav's
  permission, Nebula reads WhatsApp *notifications* on his own phone (sender
  + message preview as shown in the notification) and summarises those.
  It only sees what the notification shows, and only while notifications are
  enabled. (The upstream app already has a notifications reader this can
  build on.)
- WhatsApp Business Platform API exists, but only for a business number
  sending/receiving as a business — it cannot read personal chats.

### "Call me and tell me" — honest limits

- Nebula running on the same phone cannot place a real phone call to that
  same phone. The realistic equivalent: a loud voice briefing — Nebula
  speaks the summary and posts a high-priority notification, either when a
  new important message arrives, on a schedule (morning/evening brief), or
  when Baargav taps the brain and asks.
- A true phone call would need Nebula running on another device (PC/second
  phone) plus a calling service, which is paid/complex; not planned unless
  Baargav asks for it.

### Privacy rules for this feature

- Message/mail content stays on Baargav's device except the short text sent
  to his chosen AI for summarising; login codes and banking apps are never
  read aloud (existing upstream rule, kept).
- Nothing is connected and no credentials are added until Baargav signs in
  himself through the official flows.

## Planned: "Nebula, clear notifications" (Baargav said yes, 2026-12-31)

Baargav asked whether Nebula can clear his notifications on voice command
and said yes to adding it. Design/stub is in
`frontend/src/lib/messageBrief.ts` (`clearNotifications(scope)`,
`parseClearCommand`, `CLEAR_NOTIFICATION_PHRASES`); it is **not wired to
Android yet** and the stub clears nothing.

- Voice phrases (after the "Nebula" wake word): "clear notifications" /
  "clear all notifications" (all), "clear WhatsApp notifications"
  (WhatsApp only), "clear Gmail notifications" / "clear mail
  notifications" (Gmail only).
- Android route: the same **notification-access permission** as the
  WhatsApp briefings, granted by Baargav himself for Nebula's
  `NoticeService` (`NotificationListenerService`). All =
  `cancelAllNotifications()`; WhatsApp/Gmail only = walk
  `getActiveNotifications()`, match package (`com.whatsapp` /
  `com.whatsapp.w4b`, `com.google.android.gm`), `cancelNotification(key)`
  each. Needs a small native Tauri command bridge that does not exist yet.
  Without the permission, Nebula must say so and offer the settings
  screen — never pretend it cleared anything.
- Honest limits: **ongoing notifications cannot be dismissed** by any app
  (call in progress, music playing, downloads, VPN, some system ones), so
  Nebula reports "cleared N, M could not be cleared". Clearing only
  removes the notification from the shade; the WhatsApp message / Gmail
  mail itself is not deleted.
- Safety: no undo, and a misheard command could wipe notifications he
  still needs, so **clear-all asks once by default**
  (`confirmBeforeClearAll: true` — "Clear all notifications? Say yes or
  no"); Baargav can turn that off in settings. Scoped clears don't ask.
  Voice command only — no auto-clearing on a schedule or on arrival
  unless he explicitly enables it later.
