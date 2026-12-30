package com.manalejandro.cf_cloud_app

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.security.KeyStore
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal data class SyncFolder(val id: String, val account: String, val tree: String, val remoteParent: String?, val rootName: String, val enabled: Boolean, val status: String, val lastRun: Long)
internal class SyncStore(private val context: Context, private val origin:String=CLOUD_ORIGIN) {
 companion object {
 private val lock = Any()
 private const val ALIAS = "cfcloud-sync-session-v1"
 }
 private val prefs = context.getSharedPreferences(if(origin==CLOUD_ORIGIN)"cfcloud_sync_private_v1" else "cfcloud_sync_"+originKey(origin), Context.MODE_PRIVATE)
 private fun read(): List<SyncFolder> {
 val a = JSONArray(prefs.getString("folders","[]"))
 return List(a.length()) { i -> a.getJSONObject(i).let { o ->
 SyncFolder(o.getString("id"), o.getString("account"),o.getString("tree"), if(o.isNull("parent"))null else o.getString("parent"),o.getString("name"),o.getBoolean("enabled"),o.getString("status"),o.optLong("lastRun"))
 } }
 }
 private fun write(rows: List<SyncFolder>) {
 val a=JSONArray()
 rows.forEach { f -> a.put(JSONObject().put("id",f.id).put("account",f.account).put("tree",f.tree).put("parent",f.remoteParent?:JSONObject.NULL).put("name",f.rootName).put("enabled",f.enabled).put("status",f.status).put("lastRun",f.lastRun)) }
 check(prefs.edit().putString("folders",a.toString()).commit())
 }
 fun get(account: String): List<SyncFolder> = synchronized(lock){read().filter{it.account==account}}
 fun add(account: String, tree: Uri, parent: String?, rootName: String): SyncFolder = synchronized(lock){
 val rows=read()
 require(rows.none{it.tree==tree.toString()}){"sync_exists"}
 require(rows.size<16){"too_many_items"}
 val id=UUID.randomUUID().toString()
 val remote=syncName(rootName," - sync "+id.take(8))
 val f=SyncFolder(id,account,tree.toString(),parent,remote,true,"pending",0)
 context.contentResolver.takePersistableUriPermission(tree,Intent.FLAG_GRANT_READ_URI_PERMISSION)
 try { write(rows+f) } catch(e:Exception) {
 runCatching{context.contentResolver.releasePersistableUriPermission(tree,Intent.FLAG_GRANT_READ_URI_PERMISSION)}
 throw e
 }
 f
 }
 fun update(account:String,id:String,transform:(SyncFolder)->SyncFolder) = synchronized(lock){write(read().map{if(it.account==account&&it.id==id)transform(it)else it})}
 fun enabled(account:String,id:String) = synchronized(lock){read().any{it.account==account&&it.id==id&&it.enabled}}
 fun remove(account:String,id:String) = synchronized(lock) {
 val rows=read(); val f=rows.firstOrNull{it.account==account&&it.id==id}?:return@synchronized
 write(rows.filterNot{it.id==id})
 val cleanup=prefs.edit().remove("root."+id);prefs.all.keys.filter{it.startsWith("hash."+id+".")}.forEach{cleanup.remove(it)};cleanup.commit()
 runCatching{context.contentResolver.releasePersistableUriPermission(Uri.parse(f.tree),Intent.FLAG_GRANT_READ_URI_PERMISSION)}
 }
 fun root(id:String):String? = synchronized(lock){prefs.getString("root."+id,null)}
 fun saveRoot(id:String,remote:String) = synchronized(lock){if(read().any{it.id==id})check(prefs.edit().putString("root."+id,remote).commit())}
 fun knownHash(folder:String, remote:String):String? = synchronized(lock){prefs.getString("hash."+folder+"."+remote,null)}
 fun saveHash(folder:String, remote:String, hash:String) = synchronized(lock){if(read().any{it.id==folder})check(prefs.edit().putString("hash."+folder+"."+remote,hash).commit())}
 fun pause(account:String, status:String="paused") = synchronized(lock){write(read().map{if(it.account==account)it.copy(enabled=false,status=status)else it})}
 private fun key(create:Boolean): SecretKey? {
 val ks=KeyStore.getInstance("AndroidKeyStore").apply{load(null)}
 val existing=ks.getKey(ALIAS,null) as? SecretKey
 if(existing!=null||!create)return existing
 return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore").apply{
 init(KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
 .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
 }.generateKey()
 }
 fun saveSession(account:String,cookie:String) = synchronized(lock){
 val cipher=Cipher.getInstance("AES/GCM/NoPadding")
 cipher.init(Cipher.ENCRYPT_MODE,requireNotNull(key(true)))
 cipher.updateAAD((if(origin==CLOUD_ORIGIN) account else origin+"|"+account).toByteArray(Charsets.UTF_8))
 val enc=cipher.doFinal(cookie.toByteArray(Charsets.UTF_8))
 check(prefs.edit().putString("account",account).putString("session",Base64.encodeToString(cipher.iv+enc,Base64.NO_WRAP)).commit())
 }
 fun session():Pair<String,String>? = synchronized(lock){
 try {
 val account=prefs.getString("account",null)?:return@synchronized null
 val blob=Base64.decode(prefs.getString("session",null)?:return@synchronized null,Base64.NO_WRAP)
 if(blob.size<29)return@synchronized null
 val k=key(false)?:return@synchronized null
 val cipher=Cipher.getInstance("AES/GCM/NoPadding")
 cipher.init(Cipher.DECRYPT_MODE,k,GCMParameterSpec(128,blob.copyOfRange(0,12)))
 cipher.updateAAD((if(origin==CLOUD_ORIGIN) account else origin+"|"+account).toByteArray(Charsets.UTF_8))
 account to String(cipher.doFinal(blob.copyOfRange(12,blob.size)),Charsets.UTF_8)
 }catch(_:Exception){null}
 }
 fun sessionAccount():String? = synchronized(lock){prefs.getString("account",null)}
 fun clearSession() = synchronized(lock){check(prefs.edit().remove("account").remove("session").commit())}
}
internal fun syncName(name:String,suffix:String):String {
 var base=validCloudName(name)
 while((base+suffix).toByteArray(Charsets.UTF_8).size>180){
 val last=base.offsetByCodePoints(base.length,-1);base=base.substring(0,last).trimEnd()
 }
 return validCloudName(base+suffix)
}
