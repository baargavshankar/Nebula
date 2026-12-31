/**
 * Nebula voice reminders — design/stub (Baargav asked, 2026-12-31).
 *
 * "Nebula, remind me at 6 to call Dad" -> parse time + task, confirm aloud,
 * then at that time post an Android notification/alarm and speak the
 * reminder. "Snooze" / "done" by voice.
 *
 * NOT wired yet: this module only parses phrases and models reminders.
 * Real firing needs a native bridge: Android AlarmManager exact alarm
 * (SCHEDULE_EXACT_ALARM permission on newer Android) or a foreground
 * service, plus POST_NOTIFICATIONS permission, granted by Baargav himself.
 * Reminders must survive app restart (persisted storage) and reboot
 * (BOOT_COMPLETED reschedule) — neither exists yet, so nothing here
 * promises a reminder will actually fire.
 */

export type Reminder = {
  id: string;
  task: string;
  /** Epoch ms when it should fire (local time resolved by the parser). */
  dueAt: number;
  status: 'pending' | 'done' | 'snoozed';
  createdAt: number;
};

export type ParsedReminder = { task: string; dueAt: number; spokenConfirm: string };

const SNOOZE_MINUTES = 10;

function atTime(base: Date, hour: number, minute: number): Date {
  const d = new Date(base);
  d.setHours(hour, minute, 0, 0);
  return d;
}

/**
 * Parse "remind me at 6 to call Dad", "remind me at 6:30 pm to ...",
 * "remind me in 20 minutes to ...", "remind me tomorrow at 9 to ...".
 * A bare hour with no am/pm is taken as the next occurrence of that hour
 * (6 -> 6 PM if 6 AM already passed today, else 6 AM). Returns null when
 * the phrase is not a reminder or has no task/time — Nebula then asks.
 */
export function parseReminderCommand(utterance: string, now = new Date()): ParsedReminder | null {
  const text = utterance.trim().replace(/\s+/g, ' ');
  const rel = /^remind me in (\d{1,3}) (minutes?|mins?|hours?|hrs?) to (.+)$/i.exec(text);
  if (rel) {
    const n = Number(rel[1]);
    const ms = /^h/i.test(rel[2]) ? n * 3_600_000 : n * 60_000;
    const task = rel[3].replace(/[.!]+$/, '');
    if (!task || n <= 0) return null;
    return { task, dueAt: now.getTime() + ms, spokenConfirm: `Okay, I will remind you in ${n} ${rel[2].toLowerCase()} to ${task}.` };
  }
  const abs = /^remind me (tomorrow )?at (\d{1,2})(?::(\d{2}))?\s*(am|pm)? to (.+)$/i.exec(text);
  if (!abs) return null;
  const task = abs[5].replace(/[.!]+$/, '');
  let hour = Number(abs[2]);
  const minute = abs[3] ? Number(abs[3]) : 0;
  if (!task || hour > 23 || minute > 59) return null;
  const meridiem = abs[4]?.toLowerCase();
  if (meridiem === 'pm' && hour < 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;
  let due = atTime(now, hour, minute);
  if (abs[1]) due.setDate(due.getDate() + 1);
  else if (!meridiem && due.getTime() <= now.getTime()) {
    // Bare hour already passed: try +12h today, else tomorrow.
    const later = atTime(now, (hour + 12) % 24, minute);
    due = later.getTime() > now.getTime() ? later : new Date(due.getTime() + 86_400_000);
  } else if (due.getTime() <= now.getTime()) {
    due = new Date(due.getTime() + 86_400_000); // explicit am/pm passed -> tomorrow
  }
  const when = due.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const day = due.getDate() === now.getDate() ? 'today' : 'tomorrow';
  return { task, dueAt: due.getTime(), spokenConfirm: `Okay, I will remind you ${day} at ${when} to ${task}.` };
}

export type ReminderReply = 'snooze' | 'done' | null;

/** Parse the reply when a reminder fires: "snooze" / "done" (and variants). */
export function parseReminderReply(utterance: string): ReminderReply {
  const text = utterance.toLowerCase().replace(/[?.!,]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^(snooze|later|remind me later|in 10 minutes?)$/.test(text)) return 'snooze';
  if (/^(done|ok done|completed|finished|got it)$/.test(text)) return 'done';
  return null;
}

/** Apply snooze/done to a reminder (pure; persistence/native alarm not wired). */
export function applyReminderReply(reminder: Reminder, reply: Exclude<ReminderReply, null>, now = new Date()): Reminder {
  if (reply === 'done') return { ...reminder, status: 'done' };
  return { ...reminder, status: 'snoozed', dueAt: now.getTime() + SNOOZE_MINUTES * 60_000 };
}

export function formatReminderSpoken(reminder: Reminder): string {
  return `Reminder: ${reminder.task}. Say snooze, or done.`;
}
import { invoke } from '@tauri-apps/api/core';
export async function reminderCommand(text:string):Promise<string|null>{
 const clean=text.replace(/^(hey\s+)?nebula[\s,.!]*/i,'');
 const p=parseReminderCommand(clean); if(!p) return null;
 const id=String(Date.now());
 try{await invoke('plugin:ultronreminder|schedule',{id,task:p.task,dueAt:p.dueAt});return p.spokenConfirm}catch{return 'I could not set that reminder. Allow notifications and exact alarms for Nebula, then ask again.'}
}
