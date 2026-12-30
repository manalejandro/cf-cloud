package com.manalejandro.cf_cloud_app

import android.content.Context
import android.net.Uri
import android.net.Network
import android.os.SystemClock
import java.io.File
import java.io.OutputStream
import java.io.IOException
import java.security.DigestOutputStream
import java.security.MessageDigest
import java.util.concurrent.CancellationException

internal fun digestHex(data: ByteArray): String = data.joinToString("") { "%02x".format(it.toInt() and 255) }
internal fun versionName(name:String,hash:String):String {
 require(hash.matches(Regex("[a-f0-9]{64}")))
 val extensionIndex=name.lastIndexOf('.')
 val ext=if(extensionIndex>0 && name.length-extensionIndex<=16) name.substring(extensionIndex) else ""
 val stem=name.removeSuffix(ext)
 return if(stem=="."||stem==".."||stem.trim()!=stem||stem.isEmpty()) syncName(name," - sync "+hash.take(20)) else syncName(stem," - sync "+hash.take(20)+ext)
}

internal class FolderSync(private val context: Context, private val network: Network?, private val stopped: ()->Boolean) {
 private val selectedOrigin=ServerSettings(context).origin()
 private val origin=selectedOrigin ?: CLOUD_ORIGIN
 private val store=SyncStore(context,origin)
 private val client=CloudClient(network,origin)
 private val deadline=SystemClock.elapsedRealtime()+7*60_000L
 private var account=""
 private fun active(folder:SyncFolder?=null) {
 val connectivity=context.getSystemService(android.net.ConnectivityManager::class.java)
 val selectedNetwork=network ?: connectivity.activeNetwork
 val capabilities=connectivity.getNetworkCapabilities(selectedNetwork)
 if(capabilities?.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_NOT_METERED)!=true)throw CancellationException()
 if(selectedOrigin==null || ServerSettings(context).origin()!=origin || stopped() || Thread.currentThread().isInterrupted || SystemClock.elapsedRealtime()>deadline || store.sessionAccount()!=account || (folder!=null && !store.enabled(account,folder.id))) throw CancellationException()
 }
 private fun status(f:SyncFolder,value:String) {
 store.update(account,f.id){if(it.enabled&&store.sessionAccount()==account)it.copy(status=value,lastRun=System.currentTimeMillis())else it}
 }
 private fun list(parent:String?, f:SyncFolder):Pair<CloudListing,MutableList<CloudItem>> {
 active(f)
 val first=client.listing(parent)
 val rows=first.items.toMutableList()
 var next=first.nextOffset
 val seen=mutableSetOf<Int>()
 while(next!=null) {
 active(f)
 require(seen.add(next)&&rows.size<10000){"too_many_items"}
 val page=client.listing(parent,next)
 rows.addAll(page.items);next=page.nextOffset
 }
 require(rows.map{it.id}.distinct().size==rows.size){"sync_conflict"}
 return first to rows
 }
 private fun folder(parent:String?,name:String, f:SyncFolder,children:MutableList<CloudItem>):CloudItem {
 active(f)
 val existing=children.singleOrNull{it.name==name}
 if(existing!=null) {require(existing.folder){"sync_conflict"};return existing}
 val created=client.folder(name,parent)
 require(created.folder&&created.name==name){"sync_conflict"}
 children.add(created)
 return created
 }
 private fun same(f:SyncFolder,remote:CloudItem,hash:String,size:Long):Boolean {
 if(remote.folder||remote.size!=size)return false
 val known=store.knownHash(f.id,remote.id)
 if(known!=null)return known==hash
 active(f)
 val md=MessageDigest.getInstance("SHA-256")
 val sink=object:OutputStream(){override fun write(b:Int){};override fun write(b:ByteArray,off:Int,len:Int){}}
 DigestOutputStream(sink,md).use{client.download(remote,it){active(f)}}
 val actual=digestHex(md.digest())
 active(f);store.saveHash(f.id,remote.id,actual)
 return actual==hash
 }
 private fun synchronize(f:SyncFolder) {
 active(f)
 val nodes=selectedTree(context.contentResolver,Uri.parse(f.tree)){active(f)}
 validateUpload(nodes,null,null)
 val (destination, siblings)=list(f.remoteParent,f)
 require(destination.canUpload){"permission_denied"}
 val previous=store.root(f.id)
 val root=if(previous==null) {
 folder(f.remoteParent,f.rootName,f,siblings).also{active(f);store.saveRoot(f.id,it.id)}
 } else {
 siblings.singleOrNull{it.id==previous&&it.folder&&it.name==f.rootName}?:error("sync_conflict")
 }
 val ids=mutableMapOf(nodes.first().path to root.id)
 val cache=mutableMapOf<String,MutableList<CloudItem>>()
 var uploaded=0;var unchanged=0;var directories=0
 for(node in nodes.drop(1)) {
 active(f)
 val parent=ids.getValue(node.path.dropLast(1))
 val children=cache.getOrPut(parent){list(parent,f).second}
 val name=node.path.last()
 if(node.folder) {
 ids[node.path]=folder(parent,name,f,children).id
 directories++;continue
 }
 require(node.bytes in 0..9_999_999_999L && (destination.maxUpload==null||node.bytes<=destination.maxUpload)){"too_large"}
 require(context.cacheDir.usableSpace>node.bytes+1024*1024){"local_space"}
 val temp=File.createTempFile("cfcloud-sync-",".part",context.cacheDir)
 try {
 val md=MessageDigest.getInstance("SHA-256")
 context.contentResolver.openInputStream(requireNotNull(node.uri))?.use{source->
 DigestOutputStream(temp.outputStream(),md).use{sink->copyExact(source,sink,node.bytes){active(f)}}
 }?:error("invalid_file")
 val hash=digestHex(md.digest())
 val original=children.singleOrNull{it.name==name}
 if(original!=null&&same(f,original,hash,node.bytes)){unchanged++;continue}
 val target=if(original==null)name else versionName(name,hash)
 val alternate=children.singleOrNull{it.name==target}
 if(alternate!=null){
 require(same(f,alternate,hash,node.bytes)){"sync_conflict"}
 unchanged++;continue
 }
 active(f)
 val result=temp.inputStream().use{client.upload(target,parent,node.bytes,it){active(f)}}
 require(!result.folder&&result.name==target&&result.size==node.bytes){"length_mismatch"}
 active(f);store.saveHash(f.id,result.id,hash);children.add(result);uploaded++
 }finally{temp.delete()}
 }
 status(f,"ok:"+uploaded+":"+unchanged+":"+directories)
 }
 fun run():Boolean {
 if(selectedOrigin==null)return false
 val session=store.session()?:run{store.sessionAccount()?.let{store.pause(it,"auth_required");store.clearSession()};return false}
 account=session.first
 client.restoreSession(session.second)
 context.cacheDir.listFiles()?.filter{it.isFile&&it.name.startsWith("cfcloud-sync-")&&it.name.endsWith(".part")&&System.currentTimeMillis()-it.lastModified()>24*60*60_000L}?.forEach{it.delete()}
 try {
 active()
 if(client.currentUser()?.id!=account)throw CloudFailure(401,"unauthorized")
 for(f in store.get(account).filter{it.enabled}) {
 if(stopped()||SystemClock.elapsedRealtime()>deadline)return true
 try { status(f,"running");synchronize(f) }
 catch(_:CancellationException){if(store.enabled(account,f.id))status(f,"pending");return false}
 catch(e:CloudFailure){if(e.status==401)throw e;status(f,e.code)}
 catch(_:SecurityException){store.update(account,f.id){it.copy(enabled=false,status="permission_denied")}}
 catch(e:Exception){status(f,e.message?.takeIf{it.matches(Regex("[a-z_]{1,60}"))} ?: "sync_error")}
 }
 return false
 } catch(e:CloudFailure){
 if(e.status==401 && store.sessionAccount()==account){store.pause(account,"auth_required");store.clearSession();return false}
 return true
 }catch(_:CancellationException){return false}
 catch(_:IOException){return true}
 finally{client.forget()}
 }
}
