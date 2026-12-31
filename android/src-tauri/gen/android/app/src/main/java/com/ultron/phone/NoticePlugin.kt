package com.ultron.phone

import android.annotation.SuppressLint
import android.app.Activity
import android.app.Notification
import android.app.PendingIntent
import android.app.RemoteInput
import android.content.ComponentName
import android.content.Intent
import android.content.res.Resources
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import androidx.core.app.NotificationCompat
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class ReplyArgs {
    var key: String = ""
    var text: String = ""
}

@InvokeArg
class ClearArgs {
    /** all, whatsapp or gmail. */
    var scope: String = ""
    /** Clearing everything needs your yes first; the phone checks it too, not only the voice. */
    var confirmed: Boolean = false
}

/**
 * Your notifications, for frontend/src/lib/notices.ts: read when you ask, answered after your yes.
 * Android shows its own page to allow it, the first time you ask. Nothing is stored and no AI sees them.
 */
@TauriPlugin
class NoticePlugin(private val activity: Activity) : Plugin(activity) {
    private val me = ComponentName(activity, NoticeService::class.java)

    /** Notification access only (NoticeService below): Pilot/Accessibility is never involved. */
    private fun state(): String {
        val allowed = Settings.Secure.getString(activity.contentResolver, "enabled_notification_listeners").orEmpty()
            .split(':').any { ComponentName.unflattenFromString(it) == me }
        return when {
            Build.VERSION.SDK_INT < Build.VERSION_CODES.N_MR1 -> "old"
            !allowed -> "off"
            NoticeService.on == null -> "waking"
            else -> "ready"
        }
    }

    /** state: old (Android 7.0), off (not allowed yet), waking (allowed, not connected yet), ready. With ready: what is waiting, newest first. */
    @Command
    fun list(invoke: Invoke) {
        val service = NoticeService.on
        val state = state()
        val items = JSArray()
        if (state == "ready") service?.waiting().orEmpty().sortedByDescending { it.postTime }.forEach { n -> notice(n)?.let(items::put) }
        // Android can drop the connection, for one after an update of Ultron.
        if (state == "waking") NotificationListenerService.requestRebind(me)
        invoke.resolve(JSObject().apply { put("state", state); put("items", items) })
    }

    /** Android's own page: only you can allow it there. */
    @Command
    fun allow(invoke: Invoke) {
        val all = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
        val one = Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS).putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, me.flattenToString())
        try {
            activity.startActivity(if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) one else all)
        } catch (_: Exception) {
            activity.startActivity(all)
        }
        invoke.resolve()
    }

    /** Answers a message the way its own Reply button does. */
    @Command
    fun reply(invoke: Invoke) {
        val a = invoke.parseArgs(ReplyArgs::class.java)
        val n = NoticeService.on?.waiting().orEmpty().find { it.key == a.key }
        val (send, box) = n?.let { answer(it.notification) } ?: return invoke.reject("gone")
        if (a.text.isBlank() || PilotRules.blocked(n.packageName, label(n.packageName))) return invoke.reject("no")
        val words = Intent().also { RemoteInput.addResultsToIntent(arrayOf(box), it, Bundle().apply { putCharSequence(box.resultKey, a.text) }) }
        try {
            send.send(activity, 0, words)
            invoke.resolve()
        } catch (_: PendingIntent.CanceledException) {
            invoke.reject("gone")
        }
    }

    /**
     * "Clear notifications", "clear WhatsApp notifications", "clear Gmail notifications": dismisses them from
     * the shade through notification access (NoticeService.cancelNotification), never Pilot. The messages and
     * mail themselves are untouched. Clearing all is refused without your yes. Ongoing ones (a call, music,
     * a download) cannot be dismissed by any app: they are counted, not claimed away.
     * Resolves {state, cleared, couldNotClear}; state is as in list() when it is not ready.
     */
    @Command
    fun clear(invoke: Invoke) {
        val a = invoke.parseArgs(ClearArgs::class.java)
        if (!NoticeRules.knownScope(a.scope)) return invoke.reject("scope")
        if (a.scope == "all" && !a.confirmed) return invoke.reject("confirm")
        val state = state()
        if (state != "ready") {
            if (state == "waking") NotificationListenerService.requestRebind(me)
            return invoke.resolve(JSObject().apply { put("state", state); put("cleared", 0); put("couldNotClear", 0) })
        }
        val (cleared, couldNotClear) = NoticeService.on?.clear(a.scope, activity.packageName) ?: (0 to 0)
        invoke.resolve(JSObject().apply { put("state", "ready"); put("cleared", cleared); put("couldNotClear", couldNotClear) })
    }

    private fun notice(n: StatusBarNotification): JSObject? {
        val it = n.notification
        val e = it.extras
        // Not Android's own hints; bank and password apps stay private, as with Pilot.
        if (n.packageName == activity.packageName || n.packageName == "android" || PilotRules.blocked(n.packageName, label(n.packageName)) || !NoticeRules.worthReading(it.flags, it.category)) return null
        val talk = NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(it)
        // Messages without a sender are your own.
        val lines = talk?.messages.orEmpty().filter { m -> m.person != null }.takeLast(3).mapNotNull { m -> m.text?.toString() }
        val text = lines.joinToString(". ").ifBlank { (e.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: e.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty() }
        val who = (e.getCharSequence(Notification.EXTRA_TITLE) ?: talk?.conversationTitle)?.toString().orEmpty()
        if (who.isBlank() && text.isBlank()) return null
        val app = label(n.packageName)
        // Then the title is only the app's name, and nobody can say who wrote.
        val hidden = Build.VERSION.SDK_INT >= 35 && NoticeRules.isHidden(text, placeholder(), talk?.messages.orEmpty().map { m -> m.person?.name })
        return JSObject().apply {
            put("key", n.key)
            put("pkg", n.packageName)
            put("ts", n.postTime)
            put("app", app)
            put("who", if (hidden) "" else who.take(80))
            put("text", if (hidden || NoticeRules.hasCode("$who $text")) "" else text.take(600))
            put("hidden", hidden)
            put("code", NoticeRules.hasCode("$who $text"))
            put("chat", talk != null || it.category == Notification.CATEGORY_MESSAGE)
            put("canReply", !hidden && answer(it) != null)
        }
    }

    /** What Android 15 and newer put in place of a message they hide from other apps, in the phone's own language. */
    @SuppressLint("DiscouragedApi") // Android has no public name for it
    private fun placeholder(): String = try {
        val android = Resources.getSystem()
        android.getString(android.getIdentifier("redacted_notification_message", "string", "android"))
    } catch (_: Resources.NotFoundException) { "" }

    private fun label(id: String): String = with(activity.packageManager) { try { getApplicationLabel(getApplicationInfo(id, 0)).toString() } catch (_: Exception) { "" } }

    private fun answer(n: Notification): Pair<PendingIntent, RemoteInput>? = n.actions.orEmpty().firstNotNullOfOrNull { a ->
        a.remoteInputs?.firstOrNull { it.allowFreeFormInput }?.let { a.actionIntent to it }
    }
}

/** Android starts it once you allow it, and only then. It keeps nothing: it is asked for what is waiting now. */
class NoticeService : NotificationListenerService() {
    override fun onListenerConnected() { on = this }
    override fun onListenerDisconnected() { on = null }
    override fun onDestroy() { on = null; super.onDestroy() }

    fun waiting(): List<StatusBarNotification> = try { activeNotifications.orEmpty().toList() } catch (_: SecurityException) { emptyList() }

    /**
     * Dismisses the ones in scope, one by one, so the counts are real (cancelAllNotifications could not say
     * how many stayed, and would take Nebula's own too). Children before their group summary, which then goes
     * by itself. Returns cleared to couldNotClear. A summary left behind by children that stay is not counted
     * twice: it is the same staying group.
     */
    fun clear(scope: String, ownPackage: String): Pair<Int, Int> {
        val mine = waiting().filter { it.packageName != ownPackage && NoticeRules.inScope(scope, it.packageName) }
        val summaries = mine.filter { it.notification.flags and Notification.FLAG_GROUP_SUMMARY != 0 }
        val rest = mine - summaries.toSet()
        var cleared = 0
        var couldNotClear = 0
        for (n in rest) {
            if (NoticeRules.dismissible(n.notification.flags) && n.isClearable) { cancelNotification(n.key); cleared++ } else couldNotClear++
        }
        for (n in summaries) {
            // Its children are gone, so it goes with them; only a summary standing alone needs cancelling.
            val childrenStay = rest.any { it.groupKey == n.groupKey && !(NoticeRules.dismissible(it.notification.flags) && it.isClearable) }
            if (childrenStay) continue
            // Cancelling one Android already took away with its children does nothing.
            if (rest.any { it.groupKey == n.groupKey } || (NoticeRules.dismissible(n.notification.flags) && n.isClearable)) { cancelNotification(n.key); cleared++ } else couldNotClear++
        }
        return cleared to couldNotClear
    }

    companion object {
        @Volatile var on: NoticeService? = null
    }
}

object NoticeRules {
    private val QUIET = setOf(
        Notification.CATEGORY_TRANSPORT, Notification.CATEGORY_PROGRESS, Notification.CATEGORY_SERVICE, Notification.CATEGORY_SYSTEM, Notification.CATEGORY_CALL,
    )

    /** Not music, downloads or an app that is running, and not a group's summary: its messages are there one by one. */
    fun worthReading(flags: Int, category: String?): Boolean =
        flags and (Notification.FLAG_ONGOING_EVENT or Notification.FLAG_FOREGROUND_SERVICE or Notification.FLAG_GROUP_SUMMARY) == 0 && category !in QUIET

    /**
     * Android 15 hides messages it finds sensitive: every other app gets [placeholder] instead of the words.
     * In a chat it also sends one message from a person without a name, which says it in any language.
     */
    fun isHidden(text: String, placeholder: String, senders: List<CharSequence?>): Boolean =
        (placeholder.isNotBlank() && text.trim() == placeholder.trim()) || (senders.size == 1 && senders[0]?.isEmpty() == true)

    /** A login code or card number: others in the room shouldn't hear it. */
    fun hasCode(text: String): Boolean = PilotRules.redact(text) != text

    // Keep in step with sourceOfPackage in frontend/src/lib/messageBrief.ts.
    private val WHATSAPP = setOf("com.whatsapp", "com.whatsapp.w4b") // WhatsApp and WhatsApp Business
    private val GMAIL = setOf("com.google.android.gm", "com.google.android.gm.lite") // Gmail and Gmail Go

    fun knownScope(scope: String): Boolean = scope == "all" || scope == "whatsapp" || scope == "gmail"

    /** Which app's notifications a clear takes. "all" is every app; an unknown scope takes none. */
    fun inScope(scope: String, packageName: String): Boolean = when (scope) {
        "all" -> true
        "whatsapp" -> packageName in WHATSAPP
        "gmail" -> packageName in GMAIL
        else -> false
    }

    /**
     * What no app may dismiss: a call, music, a download, a VPN, anything ongoing or running in front.
     * Android's own isClearable (ongoing/no-clear) is checked alongside this in NoticeService.clear.
     * Unlike reading, clearing does not skip bank or password apps: you asked for them gone, and nothing is read.
     */
    fun dismissible(flags: Int): Boolean =
        flags and (Notification.FLAG_ONGOING_EVENT or Notification.FLAG_NO_CLEAR or Notification.FLAG_FOREGROUND_SERVICE) == 0
}
