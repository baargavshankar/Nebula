package com.ultron.phone
import android.app.*
import android.content.*
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat
import app.tauri.annotation.*
import app.tauri.plugin.*
@InvokeArg class ReminderArgs{var id:String="";var task:String="";var dueAt:Long=0}
@TauriPlugin class ReminderPlugin(private val activity:Activity):Plugin(activity){
 @Command fun schedule(invoke:Invoke){val a=invoke.parseArgs(ReminderArgs::class.java);ReminderStore.save(activity,a.id,a.task,a.dueAt);ReminderStore.arm(activity,a.id,a.task,a.dueAt);invoke.resolve()}
 @Command fun cancel(invoke:Invoke){val a=invoke.parseArgs(ReminderArgs::class.java);ReminderStore.remove(activity,a.id);invoke.resolve()}
}
object ReminderStore{
 private fun prefs(c:Context)=c.getSharedPreferences("nebula_reminders",Context.MODE_PRIVATE)
 fun save(c:Context,id:String,task:String,due:Long){prefs(c).edit().putString(id,"$due\n$task").apply()}
 fun remove(c:Context,id:String){prefs(c).edit().remove(id).apply()}
 fun arm(c:Context,id:String,task:String,due:Long){
  val am=c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
  if(Build.VERSION.SDK_INT>=31 && !am.canScheduleExactAlarms()){try{c.startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))}catch(_:Exception){}}
  val pi=PendingIntent.getBroadcast(c,id.hashCode(),Intent(c,ReminderReceiver::class.java).putExtra("id",id).putExtra("task",task),PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  try{am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,due,pi)}catch(_:Exception){am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,due,pi)}
 }
 fun rearm(c:Context){prefs(c).all.forEach{(id,v)->val p=(v as String).split("\n",limit=2);val due=p[0].toLongOrNull()?:0;if(due>System.currentTimeMillis())arm(c,id,p.getOrElse(1){""},due)}}
}
class ReminderReceiver:BroadcastReceiver(){override fun onReceive(c:Context,i:Intent){
 val id=i.getStringExtra("id")?:"";val task=i.getStringExtra("task")?:"Reminder"
 if(i.action=="SNOOZE"){val due=System.currentTimeMillis()+600000;ReminderStore.save(c,id,task,due);ReminderStore.arm(c,id,task,due);return}
 if(i.action=="DONE"){ReminderStore.remove(c,id);(c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(id.hashCode());return}
 val nm=c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
 if(Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(NotificationChannel("reminders","Nebula reminders",NotificationManager.IMPORTANCE_HIGH))
 fun act(a:String,code:Int)=PendingIntent.getBroadcast(c,id.hashCode()+code,Intent(c,ReminderReceiver::class.java).setAction(a).putExtra("id",id).putExtra("task",task),PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
 val n=NotificationCompat.Builder(c,"reminders").setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("Nebula reminder").setContentText(task).setPriority(NotificationCompat.PRIORITY_HIGH).setAutoCancel(true).addAction(0,"Snooze 10 min",act("SNOOZE",1)).addAction(0,"Done",act("DONE",2)).build()
 nm.notify(id.hashCode(),n)
}}
class BootReceiver:BroadcastReceiver(){override fun onReceive(c:Context,i:Intent){ReminderStore.rearm(c)}}
