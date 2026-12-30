package com.manalejandro.cf_cloud_app

import android.content.Intent
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.util.Locale

@Composable
internal fun CloudScreen(client: CloudClient, modifier: Modifier = Modifier, locked:Boolean=false, onServerChange:()->Unit={}) {
 val context = LocalContext.current
 val resolver = context.contentResolver
 val syncStore = remember(client.origin) { SyncStore(context.applicationContext,client.origin) }
 val uiSession=remember(client.origin){InteractiveSession(context.applicationContext,client.origin)}
 val scope = rememberCoroutineScope()
 var locale by remember { mutableStateOf(Locale.getDefault().language.takeIf { it == "es" || it == "zh" } ?: "en") }
 fun t(en: String, es: String, zh: String) = when(locale) { "es" -> es; "zh" -> zh; else -> en }
 var user by remember { mutableStateOf<CloudUser?>(null) }
 var listing by remember { mutableStateOf<CloudListing?>(null) }
 var trail by remember { mutableStateOf<List<CloudItem>>(emptyList()) }
 var email by remember { mutableStateOf("") }
 var password by remember { mutableStateOf("") }
 var token by remember { mutableStateOf("") }
 var mode by remember { mutableStateOf("login") }
 var busy by remember { mutableStateOf(false) }
 var message by remember { mutableStateOf("") }
 var progress by remember { mutableStateOf<Float?>(null) }
 var query by remember { mutableStateOf("") }
 var dialog by remember { mutableStateOf("") }
 var selection by remember { mutableStateOf<CloudItem?>(null) }
 var name by remember { mutableStateOf("") }
 var links by remember { mutableStateOf<List<Pair<String, Long>>>(emptyList()) }
 var newShare by remember { mutableStateOf<String?>(null) }
 var downloadItem by remember { mutableStateOf<CloudItem?>(null) }
 var syncRows by remember { mutableStateOf<List<SyncFolder>>(emptyList()) }
 var syncDestination by remember { mutableStateOf<String?>(null) }

 fun errorText(e: Exception): String = when ((e as? CloudFailure)?.code ?: e.message) {
 "invalid_credentials" -> t("Incorrect sign-in details", "Credenciales incorrectas", "登录信息不正确")
 "unauthorized" -> t("Session expired. Sign in again.", "Sesión caducada. Identifícate de nuevo.", "会话已过期，请重新登录。")
 "approval_required" -> t("Administrator approval required", "Pendiente de aprobación del administrador", "等待管理员批准")
 "email_verification_required" -> t("Verify your email first", "Verifica primero tu correo", "请先验证邮箱")
 "invalid_token" -> t("Invalid or expired verification link", "Enlace de verificación inválido o caducado", "验证链接无效或过期")
 "invalid_password" -> t("Use a password of at least 12 characters for registration", "Para registrarte, usa al menos 12 caracteres", "注册密码至少需要 12 个字符")
 "name_taken" -> t("This name already exists", "Ya existe ese nombre", "该名称已存在")
 "invalid_name" -> t("Invalid file or folder name", "Nombre de archivo o carpeta no válido", "文件或文件夹名无效")
 "quota_exceeded" -> t("Storage quota exceeded", "Cuota de almacenamiento superada", "存储配额不足")
 "too_large" -> t("File exceeds the upload limit", "Archivo superior al límite de subida", "文件超出上传限制")
 "length_required" -> t("File size unavailable from this provider", "El proveedor no facilita el tamaño del archivo", "无法读取文件大小")
 "length_mismatch" -> t("Transfer incomplete", "Transferencia incompleta", "传输不完整")
 "folder_not_empty" -> t("Folder must be empty", "La carpeta debe estar vacía", "文件夹必须为空")
 "permission_denied" -> t("Operation not permitted", "Operación no permitida", "无权执行此操作")
 "email_unavailable" -> t("Email unavailable", "Correo no disponible", "邮箱不可用")
 "rate_limited" -> t("Too many attempts. Try later.", "Demasiados intentos. Prueba más tarde.", "尝试次数过多，请稍后再试")
 "too_many_items" -> t("Folder exceeds the batch limit", "La carpeta supera el límite del lote", "文件夹超出批量限制")
 else -> t("Operation failed. Check your connection and try again.", "No se pudo completar. Comprueba la conexión e inténtalo de nuevo.", "操作失败，请检查网络后重试。")
 }
 suspend fun reload(target: List<CloudItem> = trail) {
 val updated = withContext(Dispatchers.IO) { client.listing(target.lastOrNull()?.id) }
 trail = target
 listing = updated
 query = ""
 }
 fun task(block: suspend () -> Unit) {
 if (busy) return
 busy = true; message = ""; progress = null
 scope.launch {
 try { block() }
 catch (e: CancellationException) { throw e }
 catch (e: Exception) {
 if (e is CloudFailure && e.status == 401 && user != null) {
 user?.let { syncStore.pause(it.id,"auth_required") }; uiSession.clear();syncStore.clearSession(); SyncScheduler.stop(context); client.forget(); user = null; listing = null; trail = emptyList(); selection = null; dialog = ""
 }
 message = errorText(e)
 }
 finally { busy = false; progress = null }
 }
 }
 fun upload(plan: () -> List<UploadNode>) {
 val destination = trail.lastOrNull()?.id
 task {
 var completed = 0
 try {
 withContext(Dispatchers.IO) {
 val current = client.listing(destination)
 require(current.canUpload) { "permission_denied" }
 val nodes = plan()
 validateUpload(nodes, current.maxUpload, current.quota?.let { (it - current.usage).coerceAtLeast(0) })
 val ids = mutableMapOf<List<String>, String>()
 for ((index, node) in nodes.withIndex()) {
 val parent = if (node.path.size == 1) destination else ids.getValue(node.path.dropLast(1))
 if (node.folder) ids[node.path] = client.folder(node.path.last(), parent).id
 else {
 resolver.openInputStream(requireNotNull(node.uri))?.use { input ->
 var previous = -1
 client.upload(node.path.last(), parent, node.bytes, input) { bytes ->
 val percent = if (node.bytes == 0L) 100 else (bytes * 100 / node.bytes).toInt()
 if (percent != previous) {
 previous = percent
 scope.launch { progress = (index + percent / 100f) / nodes.size }
 }
 }
 } ?: error("invalid_file")
 }
 completed++
 val fraction = completed.toFloat() / nodes.size
 scope.launch { progress = fraction }
 }
 }
 reload()
 message = t("Uploaded: ", "Subidos: ", "已上传：") + completed
 } catch (e: CancellationException) { throw e }
 catch (e: Exception) {
 if (e is CloudFailure && e.status == 401) throw e
 try { reload() } catch (cancel: CancellationException) { throw cancel } catch (_: Exception) {}
 message = t("Completed: ", "Completados: ", "已完成：") + completed + ". " + errorText(e)
 }
 }
 }

 val filesPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
 if (uris.isNotEmpty() && user != null) upload { selectedFiles(resolver, uris) }
 }
 fun reschedule(accountId:String, now:Boolean=false) {
 if(syncStore.get(accountId).any{it.enabled}) {
 syncStore.saveSession(accountId,requireNotNull(client.sessionCookie()))
 SyncScheduler.schedule(context,now)
 } else {syncStore.clearSession();SyncScheduler.stop(context)}
 }
 val syncPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocumentTree()) { uri ->
 val current=user;val destination=syncDestination
 if(uri!=null && current!=null)task{
 withContext(Dispatchers.IO){
 val rootId=android.provider.DocumentsContract.getTreeDocumentId(uri)
 val doc=android.provider.DocumentsContract.buildDocumentUriUsingTree(uri,rootId)
 val rootName=resolver.query(doc,arrayOf(android.provider.DocumentsContract.Document.COLUMN_DISPLAY_NAME),null,null,null)?.use{c->require(c.moveToFirst()&&!c.isNull(0));validCloudName(c.getString(0))}?:error("invalid_file")
 val mapping=syncStore.add(current.id,uri,destination,rootName)
 try{reschedule(current.id,true)}catch(e:Exception){syncStore.update(current.id,mapping.id){it.copy(enabled=false,status="sync_schedule_failed")};throw e}
 }
 syncRows=syncStore.get(current.id);dialog="sync"
 }
 }
 LaunchedEffect(locked) {
 if(locked){dialog="";password=""} else user?.let{account->client.sessionCookie()?.let{cookie->withContext(Dispatchers.IO){uiSession.save(account.id,cookie)}}}
 }
 LaunchedEffect(dialog,user?.id) {
 while(dialog=="sync" && user!=null) {
 syncRows=syncStore.get(requireNotNull(user).id)
 kotlinx.coroutines.delay(1500)
 }
 }
 val treePicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocumentTree()) { uri ->
 if (uri != null && user != null) upload { selectedTree(resolver, uri) }
 }
 val savePicker = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/octet-stream")) { uri ->
 val item = downloadItem
 downloadItem = null
 if (uri != null && item != null && user != null) task {
 withContext(Dispatchers.IO) {
 val temp = File.createTempFile("cfcloud-", ".part", context.cacheDir)
 try {
 temp.outputStream().use { out -> client.download(item, out) { bytes ->
 scope.launch { progress = if (item.size == 0L) 1f else bytes.toFloat() / item.size }
 } }
 resolver.openOutputStream(uri, "wt")?.use { out -> temp.inputStream().use { it.copyTo(out) } } ?: error("invalid_file")
 } finally { temp.delete() }
 }
 message = t("Download saved", "Descarga guardada", "下载已保存")
 }
 }
 BackHandler(enabled = busy) { message = t("A transfer is in progress", "Hay una operación en curso", "操作正在进行") }
 BackHandler(enabled = user != null && trail.isNotEmpty() && !busy) {
 task { reload(trail.dropLast(1)) }
 }
 LaunchedEffect(Unit) {
 task {
 user=withContext(Dispatchers.IO){
 val saved=uiSession.load() ?: syncStore.session()
 if(saved!=null){
 client.restoreSession(saved.second)
 val account=client.currentUser()
 if(account?.id==saved.first){uiSession.save(account.id,requireNotNull(client.sessionCookie()));SyncScheduler.schedule(context);account}
 else{uiSession.clear();syncStore.pause(saved.first,"auth_required");syncStore.clearSession();SyncScheduler.stop(context);client.forget();null}
 }else {syncStore.sessionAccount()?.let{syncStore.pause(it,"auth_required");syncStore.clearSession();SyncScheduler.stop(context)};client.currentUser()}
 }
 if(user!=null)reload()
 }
 }

 Column(modifier.fillMaxSize().imePadding().padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
 Row(Modifier.fillMaxWidth().padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically) {
 BrandMark(42)
 Spacer(Modifier.width(8.dp))
 Text("CF Cloud", style = MaterialTheme.typography.titleLarge, modifier = Modifier.weight(1f), color = MaterialTheme.colorScheme.primary)
 TextButton(onClick = { locale = when(locale) { "en" -> "es"; "es" -> "zh"; else -> "en" } }, enabled = !busy) { Text(locale.uppercase()) }
 if (user != null) TextButton(onClick = { task { val signingOut=user?.id; withContext(Dispatchers.IO) { signingOut?.let{ syncStore.pause(it) };uiSession.clear();syncStore.clearSession();SyncScheduler.stop(context);try{client.logout()}catch(_:java.io.IOException){}finally{client.forget()} }; user = null; listing = null; trail = emptyList(); password = ""; query = "" } }, enabled = !busy) { Text(t("Sign out", "Salir", "退出")) }
 }
 if (busy) {
 val p = progress
 if (p == null) LinearProgressIndicator(Modifier.fillMaxWidth())
 else LinearProgressIndicator(progress = { p.coerceIn(0f,1f) }, modifier = Modifier.fillMaxWidth())
 }
 TextButton(onClick=onServerChange, enabled=!busy&&!locked){Text(t("Server: ","Servidor: ","服务器：")+client.origin)}
 if (message.isNotBlank()) Surface(color = MaterialTheme.colorScheme.secondaryContainer, shape = MaterialTheme.shapes.medium) { Text(message, modifier = Modifier.fillMaxWidth().padding(12.dp), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSecondaryContainer) }
 val account = user
 if (account == null) {
 Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
 Text(t("Your files, everywhere", "Tus archivos, en cualquier lugar", "随时随地访问文件"), style = MaterialTheme.typography.headlineSmall)
 Text(t("Private storage on CF Cloud", "Almacenamiento privado en CF Cloud", "CF Cloud 私有存储"), color = MaterialTheme.colorScheme.onSurfaceVariant)
 Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
 FilterChip(mode == "login", { mode = "login"; token = "" }, { Text(t("Sign in", "Acceder", "登录")) }, enabled = !busy)
 FilterChip(mode == "register", { mode = "register"; token = "" }, { Text(t("Register", "Registro", "注册")) }, enabled = !busy)
 FilterChip(mode == "verify", { mode = "verify" }, { Text(t("Verify", "Verificar", "验证")) }, enabled = !busy)
 }
 if (mode != "verify") OutlinedTextField(email, { email = it }, label = { Text(t("Email or username", "Correo o usuario", "邮箱或用户名")) }, singleLine = true, enabled = !busy, modifier = Modifier.fillMaxWidth())
 else OutlinedTextField(token, { token = it }, label = { Text(t("Verification link or code", "Enlace o código de verificación", "验证链接或代码")) }, singleLine = true, enabled = !busy, modifier = Modifier.fillMaxWidth())
 OutlinedTextField(password, { password = it }, label = { Text(t("Password", "Contraseña", "密码")) }, visualTransformation = PasswordVisualTransformation(), singleLine = true, enabled = !busy, modifier = Modifier.fillMaxWidth())
 Button(onClick = {
 val action = mode
 val input = token.trim()
 val code = if (action == "verify") verificationCode(input,client.origin) else ""
 val pw = password
 task {
 try {
 user = withContext(Dispatchers.IO) {
 val result=client.authenticate(action,email.trim(),pw,code,locale)
 if(result!=null){
 uiSession.save(result.id,requireNotNull(client.sessionCookie()))
 val previous=syncStore.sessionAccount()
 if(previous!=null){
 syncStore.pause(previous);syncStore.clearSession();SyncScheduler.stop(context)
 }
 }
 result
 }
 if (user != null) reload(emptyList())
 else if (action == "verify") { mode = "login"; token = ""; message = t("Email verified. Wait for account approval.", "Correo verificado. Espera la aprobación de tu cuenta.", "邮箱已验证，请等待账户批准。") }
 else { mode = "verify"; message = t("Check your verification email.", "Revisa tu correo de verificación.", "请查看验证邮件。") }
 } finally { password = "" }
 }
 }, enabled = !busy && password.isNotEmpty() && (if (mode == "verify") token.isNotBlank() else email.isNotBlank()), modifier = Modifier.fillMaxWidth()) {
 Text(when(mode) { "register" -> t("Create account", "Crear cuenta", "创建账户"); "verify" -> t("Verify email", "Verificar correo", "验证邮箱"); else -> t("Sign in", "Acceder", "登录") })
 }
 if (mode != "verify") TextButton(onClick = { val pw = password; task { try { withContext(Dispatchers.IO) { client.authenticate("resend", email.trim(), pw, "", locale) }; mode = "verify"; message = t("Verification sent", "Verificación enviada", "验证邮件已发送") } finally { password = "" } } }, enabled = !busy && email.isNotBlank() && password.isNotBlank()) { Text(t("Resend verification", "Reenviar verificación", "重新发送验证邮件")) }
 }
 } else {
 val data = listing
 TextButton(onClick={syncRows=syncStore.get(account.id);dialog="sync"},enabled=!busy){Text(t("Folder sync","Sincronización de carpetas","文件夹同步"))}
 Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer, contentColor = MaterialTheme.colorScheme.onPrimaryContainer)) {
 Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
 Text(account.username, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleMedium)
 if (data != null) {
 Text(formatBytes(data.usage) + " / " + (data.quota?.let { formatBytes(it) } ?: t("Unlimited", "Sin límite", "无限制")))
 data.quota?.takeIf { it > 0 }?.let { q -> LinearProgressIndicator(progress = { (data.usage.toDouble()/q).toFloat().coerceIn(0f,1f) }, modifier=Modifier.fillMaxWidth()) }
 }
 }
 }
 Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
 TextButton(onClick = { task { reload(trail.dropLast(1)) } }, enabled = !busy && trail.isNotEmpty()) { Text(t("Up", "Subir", "上一级")) }
 Text(trail.joinToString("/") { it.name }.ifEmpty { t("My files", "Mis archivos", "我的文件") }, modifier = Modifier.weight(1f), maxLines=1, overflow=TextOverflow.Ellipsis, style=MaterialTheme.typography.titleMedium)
 TextButton(onClick = { task { reload() } }, enabled = !busy) { Text(t("Refresh", "Actualizar", "刷新")) }
 }
 if (data?.canUpload == true) {
 Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
 FilledTonalButton({ filesPicker.launch(arrayOf("*/*")) }, enabled=!busy, modifier=Modifier.weight(1f)) { Text(t("Files +", "Archivos +", "文件 +")) }
 FilledTonalButton({ treePicker.launch(null) }, enabled=!busy, modifier=Modifier.weight(1f)) { Text(t("Folder ↑", "Carpeta ↑", "文件夹 ↑")) }
 FilledTonalButton({ selection=null; name=""; dialog="folder" }, enabled=!busy, modifier=Modifier.weight(1f)) { Text(t("New +", "Nueva +", "新建 +")) }
 }
 }
 OutlinedTextField(query, { query=it }, label={Text(t("Search in folder", "Buscar en carpeta", "搜索文件夹"))}, singleLine=true, modifier=Modifier.fillMaxWidth())
 LazyColumn(Modifier.weight(1f).fillMaxWidth(), verticalArrangement=Arrangement.spacedBy(5.dp)) {
 val shown = data?.items.orEmpty().filter { it.name.contains(query, ignoreCase=true) }
 if (shown.isEmpty()) item { Card(Modifier.fillMaxWidth(), colors=CardDefaults.cardColors(containerColor=MaterialTheme.colorScheme.surface)) { Column(Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment=Alignment.CenterHorizontally, verticalArrangement=Arrangement.spacedBy(12.dp)) { Icon(painterResource(R.drawable.cloud_folder), contentDescription=null, tint=MaterialTheme.colorScheme.primary, modifier=Modifier.size(42.dp)); Text(t("No files to display", "No hay archivos para mostrar", "没有文件"), style=MaterialTheme.typography.titleMedium) } } }
 items(shown, key={it.id}) { entry ->
 Card(Modifier.fillMaxWidth()) {
 Row(Modifier.fillMaxWidth().padding(10.dp), verticalAlignment=Alignment.CenterVertically) {
 Surface(shape=MaterialTheme.shapes.medium, color=if(entry.folder) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.secondaryContainer) { Box(Modifier.size(44.dp), contentAlignment=Alignment.Center) { Icon(painterResource(if(entry.folder) R.drawable.cloud_folder else R.drawable.cloud_document), contentDescription=null, modifier=Modifier.size(24.dp), tint=if(entry.folder) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSecondaryContainer) } }
 Spacer(Modifier.width(12.dp))
 Column(Modifier.weight(1f).clickable(enabled=!busy) {
 if (entry.folder) task { reload(trail + entry) }
 else { selection=entry; dialog="preview" }
 }.padding(vertical=6.dp)) {
 Text(entry.name, style=MaterialTheme.typography.titleMedium, maxLines=2, overflow=TextOverflow.Ellipsis)
 Text(if(entry.folder) t("Folder", "Carpeta", "文件夹") else formatBytes(entry.size), style=MaterialTheme.typography.labelMedium, color=MaterialTheme.colorScheme.onSurfaceVariant)
 }
 TextButton(onClick={ selection=entry; dialog="actions" }, enabled=!busy, modifier=Modifier.sizeIn(minWidth=48.dp,minHeight=48.dp).semantics { contentDescription=t("File actions","Acciones del archivo","文件操作") }) { Text("⋯", style=MaterialTheme.typography.titleLarge) }
 }
 }
 }
 data?.nextOffset?.let { offset -> item { TextButton(onClick={ task {
 val next=withContext(Dispatchers.IO){client.listing(trail.lastOrNull()?.id,offset)}
 listing=next.copy(items=(data.items+next.items).distinctBy{it.id})
 } }, enabled=!busy) { Text(t("Load more", "Cargar más", "加载更多")) } } }
 }
 }
 }
 val chosen = selection
 if(!locked) when(dialog) {
 "sync" -> if(user!=null) AlertDialog(onDismissRequest={dialog=""},title={Text(t("Folder synchronization","Sincronización de carpetas","文件夹同步"))},text={
 Column(Modifier.verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(8.dp)){
 Text(t("Only selected folders are copied privately to your account over unmetered networks. New and changed files are copied; originals and previous versions are never deleted. Android schedules background runs approximately every 15 minutes; timing may vary.","Solo las carpetas seleccionadas se copian de forma privada a tu cuenta mediante redes sin límite de datos. Los archivos nuevos o modificados se copian; no se borran originales ni versiones anteriores. Android programa la tarea aproximadamente cada 15 minutos.","仅将所选文件夹通过不限流量网络复制到私人账户。新增和更改的文件会复制，不会删除原件或历史版本。Android 约每 15 分钟安排后台任务，实际时间可能变化。"))
 Text(t("Enabling sync stores your session encrypted on this device. Pause, remove, or sign out to stop syncing.","Al activar la sincronización, la sesión se guarda cifrada en este dispositivo. Pausa, elimina la vinculación o cierra sesión para detenerla.","启用同步后会在设备上加密保存会话。暂停、解除绑定或退出即可停止同步。"))
 Button(onClick={syncDestination=trail.lastOrNull()?.id;dialog="sync_consent"},enabled=!busy&&listing?.canUpload==true){Text(t("Add folder here","Vincular carpeta aquí","在此添加文件夹"))}
 syncRows.forEach{f->
 Card(Modifier.fillMaxWidth()){
 Column(Modifier.padding(10.dp)){
 Text(f.rootName,style=MaterialTheme.typography.titleSmall)
 val parts=f.status.split(":")
 Text(when(parts.first()){
 "ok"->t("Completed: ","Completado: ","已完成：")+parts.getOrElse(1){"0"}+t(" copied, "," copiados, "," 已复制，")+parts.getOrElse(2){"0"}+t(" unchanged"," sin cambios"," 未变化")
 "pending"->t("Waiting for sync","Pendiente de sincronizar","等待同步")
 "running"->t("Syncing","Sincronizando","同步中")
 "paused"->t("Paused","En pausa","已暂停")
 "auth_required"->t("Sign in and resume","Accede y reanuda","登录并继续")
 "sync_conflict"->t("Destination changed; no overwrite","Destino modificado; no se sobrescribe","目标已更改，不会覆盖")
 "permission_denied"->t("Access not permitted","Sin permiso de acceso","无访问权限")
 else->f.status
 })
 if(f.lastRun>0)Text(java.text.DateFormat.getDateTimeInstance().format(java.util.Date(f.lastRun)),style=MaterialTheme.typography.labelSmall)
 Row {
 TextButton(onClick={val id=requireNotNull(user).id;task{withContext(Dispatchers.IO){syncStore.update(id,f.id){it.copy(enabled=!f.enabled,status=if(f.enabled)"paused" else "pending")};reschedule(id,!f.enabled)};syncRows=syncStore.get(id)}},enabled=!busy){Text(if(f.enabled)t("Pause","Pausar","暂停")else t("Resume","Reanudar","继续"))}
 TextButton(onClick={val id=requireNotNull(user).id;task{withContext(Dispatchers.IO){syncStore.remove(id,f.id);reschedule(id)};syncRows=syncStore.get(id)}},enabled=!busy){Text(t("Unlink","Desvincular","解除绑定"))}
 }
 }
 }
 }
 if(syncRows.any{it.enabled}) TextButton(onClick={val id=requireNotNull(user).id;task{withContext(Dispatchers.IO){reschedule(id,true)};message=t("Sync queued on an unmetered network","Sincronización programada para una red sin límite de datos","已安排在不限流量网络同步")}},enabled=!busy){Text(t("Sync now","Sincronizar ahora","立即同步"))}
 }
 },confirmButton={TextButton({dialog=""}){Text(t("Close","Cerrar","关闭"))}})
 "sync_consent" -> AlertDialog(onDismissRequest={dialog="sync"},title={Text(t("Choose a device folder","Elige una carpeta del dispositivo","选择设备文件夹"))},text={Text(t("Files in the folder you select will be copied automatically to this private cloud location. You can stop this at any time. No files are deleted. The session will be stored encrypted.","Los archivos de la carpeta que elijas se copiarán automáticamente a esta ubicación privada. Puedes detenerlo en cualquier momento. No se elimina ningún archivo. La sesión se guardará cifrada.","所选文件夹的文件将自动复制到此私人云位置。你可以随时停止。不会删除文件。会话将加密保存。"))},confirmButton={TextButton(onClick={dialog="";syncPicker.launch(null)}){Text(t("Choose and enable","Elegir y activar","选择并启用"))}},dismissButton={TextButton(onClick={dialog="sync"}){Text(t("Cancel","Cancelar","取消"))}})

 "folder", "rename" -> AlertDialog(onDismissRequest={dialog=""}, title={Text(if(dialog=="folder")t("New folder","Nueva carpeta","新建文件夹")else t("Rename","Renombrar","重命名"))}, text={OutlinedTextField(name,{name=it},singleLine=true,label={Text(t("Name","Nombre","名称"))})}, confirmButton={TextButton(onClick={
 val rename=dialog=="rename"; val value=name; val id=chosen?.id; dialog=""
 task { withContext(Dispatchers.IO) { if(rename && id!=null)client.rename(id,value) else client.folder(value,trail.lastOrNull()?.id) }; reload() }
 },enabled=name.isNotBlank()&&!busy){Text(t("Save","Guardar","保存"))}},dismissButton={TextButton({dialog=""}){Text(t("Cancel","Cancelar","取消"))}})
 "preview" -> if(chosen!=null && !chosen.folder && user!=null) FilePreviewDialog(client,chosen,locale,onClose={dialog=""},onDownload={dialog="";downloadItem=chosen;savePicker.launch(chosen.name)},onSessionExpired={dialog="";task{throw CloudFailure(401,"unauthorized")}})
 "actions" -> if(chosen!=null) AlertDialog(onDismissRequest={dialog=""},title={Text(chosen.name)},text={
 Column {
 if(!chosen.folder) {
 TextButton({dialog="preview"}){Text(t("Preview","Vista previa","预览"))}
 TextButton({dialog="";downloadItem=chosen;savePicker.launch(chosen.name)}){Text(t("Download","Descargar","下载"))}
 TextButton({dialog="";task{links=withContext(Dispatchers.IO){client.shares(chosen.id)};newShare=null;dialog="shares"}}){Text(t("Share links","Enlaces compartidos","分享链接"))}
 }
 if(listing?.canUpload==true) TextButton({name=chosen.name;dialog="rename"}){Text(t("Rename","Renombrar","重命名"))}
 if(listing?.canDelete==true) TextButton({dialog="delete"}){Text(t("Delete","Eliminar","删除"))}
 }
 },confirmButton={TextButton({dialog=""}){Text(t("Close","Cerrar","关闭"))}})
 "delete" -> if(chosen!=null) AlertDialog(onDismissRequest={dialog=""},title={Text(t("Delete this item?","¿Eliminar este elemento?","删除此项目？"))},text={Text(chosen.name)},confirmButton={TextButton({dialog="";task{withContext(Dispatchers.IO){client.delete(chosen.id)};reload()}}){Text(t("Delete","Eliminar","删除"))}},dismissButton={TextButton({dialog=""}){Text(t("Cancel","Cancelar","取消"))}})
 "shares" -> if(chosen!=null) AlertDialog(onDismissRequest={dialog="";newShare=null},title={Text(t("Share links","Enlaces compartidos","分享链接"))},text={
 Column(Modifier.verticalScroll(rememberScrollState())) {
 Text(t("Anyone with a link can download until it expires.","Cualquiera con el enlace podrá descargar hasta que caduque.","知道链接的人可在到期前下载。"))
 TextButton({task{newShare=withContext(Dispatchers.IO){client.createShare(chosen.id,86400)};links=withContext(Dispatchers.IO){client.shares(chosen.id)}}},enabled=!busy){Text(t("Create 24h link","Crear enlace de 24 h","创建 24 小时链接"))}
 newShare?.let { url -> TextButton({context.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,url),null))}){Text(t("Share new link","Compartir nuevo enlace","分享新链接"))} }
 links.forEach { link -> TextButton({task{withContext(Dispatchers.IO){client.revokeShare(link.first)};newShare=null;links=withContext(Dispatchers.IO){client.shares(chosen.id)}}},enabled=!busy){Text(t("Revoke link ending ","Revocar enlace terminado en ","撤销链接 ") + link.first.takeLast(6))} }
 }
 },confirmButton={TextButton({dialog="";newShare=null}){Text(t("Close","Cerrar","关闭"))}})
 }
}
private fun formatBytes(n:Long):String {
 val units=listOf("B","KB","MB","GB","TB")
 var v=n.toDouble();var i=0
 while(v>=1024&&i<units.lastIndex){v/=1024;i++}
 return if(i==0) n.toString()+" B" else String.format(Locale.getDefault(),"%.1f %s",v,units[i])
}
