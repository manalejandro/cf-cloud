package com.manalejandro.cf_cloud_app

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

internal object SyncScheduler {
 private const val PERIODIC=42701
 private const val NOW=42702
 private fun scheduler(context:Context)=context.getSystemService(JobScheduler::class.java)
 fun stop(context:Context){scheduler(context).cancel(PERIODIC);scheduler(context).cancel(NOW)}
 fun schedule(context:Context, now:Boolean=false) {
 val origin=ServerSettings(context).origin()?:run{stop(context);return}
 val store=SyncStore(context,origin)
 val account=store.sessionAccount()
 if(account==null||store.get(account).none{it.enabled}){stop(context);return}
 val s=scheduler(context)
 fun builder(id:Int)=JobInfo.Builder(id,ComponentName(context,SyncJob::class.java)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_UNMETERED)
 if(s.getPendingJob(PERIODIC)==null){
 val periodic=builder(PERIODIC).setPeriodic(15*60_000L).setPersisted(true)
 if(Build.VERSION.SDK_INT>=26)periodic.setRequiresBatteryNotLow(true)
 check(s.schedule(periodic.build())==JobScheduler.RESULT_SUCCESS){"sync_schedule_failed"}
 }
 if(now && s.getPendingJob(NOW)==null)check(s.schedule(builder(NOW).build())==JobScheduler.RESULT_SUCCESS){"sync_schedule_failed"}
 }
}

class SyncJob:JobService() {
 companion object {private val worker=Executors.newSingleThreadExecutor()}
 private val active=mutableMapOf<Int,AtomicBoolean>()
 private val main=Handler(Looper.getMainLooper())
 override fun onStartJob(params:JobParameters):Boolean {
 val cancel=AtomicBoolean(false);active[params.jobId]=cancel
 val network=if(Build.VERSION.SDK_INT>=28)params.network else null
 worker.execute{
 val retry=if(cancel.get())false else runCatching{FolderSync(applicationContext,network){cancel.get()}.run()}.getOrDefault(false)
 main.post{if(active[params.jobId]===cancel){active.remove(params.jobId);jobFinished(params,retry)}}
 }
 return true
 }
 override fun onStopJob(params:JobParameters):Boolean {
 active.remove(params.jobId)?.set(true)
 return false
 }
 override fun onDestroy(){active.values.forEach{it.set(true)};active.clear();super.onDestroy()}
}
