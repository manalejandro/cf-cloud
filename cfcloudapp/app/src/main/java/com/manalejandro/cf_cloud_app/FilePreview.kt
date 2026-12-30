package com.manalejandro.cf_cloud_app

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import android.widget.MediaController
import android.widget.VideoView
import androidx.compose.foundation.Image
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.SecureFlagPolicy
import androidx.core.graphics.createBitmap
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import java.io.File
import java.util.Locale
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

internal enum class PreviewKind { PDF, IMAGE, TEXT, MEDIA, UNSUPPORTED }
internal const val PREVIEW_LIMIT = 32L * 1024 * 1024
internal const val TEXT_PREVIEW_LIMIT = 512L * 1024

internal fun previewKind(name: String): PreviewKind = when (name.substringAfterLast('.', "").lowercase(Locale.ROOT)) {
 "pdf" -> PreviewKind.PDF
 "jpg", "jpeg", "png", "webp", "gif", "bmp", "heic", "heif" -> PreviewKind.IMAGE
 "txt", "md", "csv", "tsv", "json", "xml", "html", "htm", "log", "yaml", "yml", "ini", "toml", "css", "js", "kt", "java", "py", "sql" -> PreviewKind.TEXT
 "mp4", "webm", "m4v", "3gp", "mp3", "m4a", "aac", "wav", "ogg", "flac" -> PreviewKind.MEDIA
 else -> PreviewKind.UNSUPPORTED
}

internal fun previewAllowed(kind: PreviewKind, size: Long): Boolean =
 kind != PreviewKind.UNSUPPORTED && size in 0..(if (kind == PreviewKind.TEXT) TEXT_PREVIEW_LIMIT else PREVIEW_LIMIT)

internal fun previewDimensions(width: Int, height: Int): Pair<Int, Int> {
 require(width > 0 && height > 0)
 val scale = min(1.0, min(2048.0 / max(width, height), sqrt(3_000_000.0 / width / height)))
 return max(1, (width * scale).toInt()) to max(1, (height * scale).toInt())
}

private fun readImage(file: File): Bitmap {
 val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
 BitmapFactory.decodeFile(file.path, bounds)
 require(bounds.outWidth > 0 && bounds.outHeight > 0)
 var sample = 1
 while (max(bounds.outWidth, bounds.outHeight) / sample > 2048 ||
 bounds.outWidth.toLong() / sample * (bounds.outHeight / sample) > 3_000_000L) sample *= 2
 return requireNotNull(BitmapFactory.decodeFile(file.path, BitmapFactory.Options().apply { inSampleSize = sample }))
}

internal fun pdfPageCount(file: File): Int =
 ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { fd ->
 PdfRenderer(fd).use { renderer -> renderer.pageCount }
 }

internal fun readPdfPage(file: File, index: Int): Bitmap =
 ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { fd ->
 PdfRenderer(fd).use { renderer ->
 renderer.openPage(index).use { page ->
 val (w, h) = previewDimensions(page.width.coerceAtMost(100000) * 3, page.height.coerceAtMost(100000) * 3)
 createBitmap(w, h, Bitmap.Config.ARGB_8888).also { bitmap ->
 bitmap.eraseColor(Color.WHITE)
 page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
 }
 }
 }
 }

@Composable
internal fun FilePreviewDialog(
 client: CloudClient,
 item: CloudItem,
 locale: String,
 onClose: () -> Unit,
 onDownload: () -> Unit,
 onSessionExpired: () -> Unit
) {
 val context = LocalContext.current
 fun t(en: String, es: String, zh: String) = when (locale) { "es" -> es; "zh" -> zh; else -> en }
 val kind = remember(item.name) { previewKind(item.name) }
 val allowed = previewAllowed(kind, item.size)
 var file by remember(item.id) { mutableStateOf<File?>(null) }
 var text by remember(item.id) { mutableStateOf<String?>(null) }
 var bitmap by remember(item.id) { mutableStateOf<Bitmap?>(null) }
 var loading by remember(item.id) { mutableStateOf(allowed) }
 var failed by remember(item.id) { mutableStateOf(false) }
 var count by remember(item.id) { mutableIntStateOf(0) }
 var page by remember(item.id) { mutableIntStateOf(0) }
 var attempt by remember(item.id) { mutableIntStateOf(0) }
 LaunchedEffect(client, item.id, attempt) {
 if (!allowed) return@LaunchedEffect
 file = null; text = null; bitmap = null; count = 0; page = 0
 failed = false; loading = true
 var temporary: File? = null
 try {
 val job = currentCoroutineContext()
 val temp = withContext(Dispatchers.IO) {
 val f = File.createTempFile("cfcloud-preview-", ".tmp", context.cacheDir)
 temporary = f
 f.outputStream().use { out -> client.download(item, out) { _ ->
 job.ensureActive()
 } }
 f
 }
 when (kind) {
 PreviewKind.TEXT -> text = withContext(Dispatchers.IO) { temp.readText(Charsets.UTF_8) }
 PreviewKind.IMAGE -> bitmap = withContext(Dispatchers.IO) { readImage(temp) }
 PreviewKind.PDF -> count = withContext(Dispatchers.IO) { pdfPageCount(temp).also { require(it > 0) } }
 else -> Unit
 }
 file = temp
 loading = false
 awaitCancellation()
 } catch (e: CancellationException) {
 throw e
 } catch (e: CloudFailure) {
 loading = false; failed = true
 if (e.status == 401) onSessionExpired()
 } catch (_: Exception) {
 loading = false; failed = true
 } finally {
 withContext(NonCancellable + Dispatchers.IO) { temporary?.delete() }
 }
 }
 LaunchedEffect(file, page, attempt) {
 val temp = file ?: return@LaunchedEffect
 if (kind != PreviewKind.PDF) return@LaunchedEffect
 bitmap = null
 try {
 bitmap = withContext(Dispatchers.IO) { readPdfPage(temp, page) }
 } catch (e: CancellationException) { throw e }
 catch (_: Exception) { failed = true }
 }

 Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false, securePolicy = SecureFlagPolicy.SecureOn)) {
 Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
 Column(Modifier.fillMaxSize().safeDrawingPadding().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
 Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
 TextButton(onClick = onClose) { Text(t("Close", "Cerrar", "关闭")) }
 Text(item.name, modifier = Modifier.weight(1f), maxLines = 2, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleMedium)
 }
 if (kind == PreviewKind.PDF && count > 0 && !failed) {
 Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically) {
 TextButton(onClick = { bitmap = null; page-- }, enabled = page > 0 && bitmap != null) { Text(t("Previous", "Anterior", "上一页")) }
 Text(t("Page", "Página", "页") + " " + (page + 1) + " / " + count)
 TextButton(onClick = { bitmap = null; page++ }, enabled = page < count - 1 && bitmap != null) { Text(t("Next", "Siguiente", "下一页")) }
 }
 }
 Box(Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) {
 when {
 !allowed -> Text(if (kind == PreviewKind.UNSUPPORTED)
 t("No preview for this format. You can download the original.", "No hay vista previa para este formato. Puedes descargar el original.", "此格式无法预览，可以下载原文件。")
 else t("This file is too large to preview here.", "Este archivo es demasiado grande para previsualizarlo aquí.", "文件过大，无法预览。"))
 failed -> Column(horizontalAlignment = Alignment.CenterHorizontally) {
 Text(t("Could not display this file.", "No se pudo mostrar el archivo.", "无法显示文件。"))
 TextButton(onClick = { attempt++ }) { Text(t("Try again", "Reintentar", "重试")) }
 }
 loading || (kind == PreviewKind.PDF && bitmap == null) -> Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
 CircularProgressIndicator()
 Text(t("Loading preview…", "Cargando vista previa…", "正在加载预览…"))
 }
 bitmap != null -> {
 val image = requireNotNull(bitmap)
 key(page, image) {
 var scale by remember { mutableFloatStateOf(1f) }
 var x by remember { mutableFloatStateOf(0f) }
 var y by remember { mutableFloatStateOf(0f) }
 Box(Modifier.fillMaxSize().clipToBounds().pointerInput(image) {
 detectTransformGestures { _, pan, zoom, _ ->
 scale = (scale * zoom).coerceIn(1f, 4f)
 if (scale == 1f) { x = 0f; y = 0f }
 else {
 x = (x + pan.x).coerceIn(-size.width * (scale - 1) / 2f, size.width * (scale - 1) / 2f)
 y = (y + pan.y).coerceIn(-size.height * (scale - 1) / 2f, size.height * (scale - 1) / 2f)
 }
 }
 }, contentAlignment = Alignment.Center) {
 Image(image.asImageBitmap(), item.name, Modifier.fillMaxSize().graphicsLayer(scaleX = scale, scaleY = scale, translationX = x, translationY = y), contentScale = ContentScale.Fit)
 }
 }
 }
 text != null -> SelectionContainer {
 Text(requireNotNull(text), Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(8.dp), style = MaterialTheme.typography.bodyMedium)
 }
 kind == PreviewKind.MEDIA && file != null -> {
 val mediaFile = requireNotNull(file)
 key(mediaFile) {
 var view by remember { mutableStateOf<VideoView?>(null) }
 var ready by remember { mutableStateOf(false) }
 AndroidView(factory = { ctx ->
 VideoView(ctx).apply {
 view = this
 val controls = MediaController(ctx)
 setMediaController(controls)
 controls.setAnchorView(this)
 setOnPreparedListener { ready = true }
 setOnErrorListener { _, _, _ -> failed = true; true }
 setVideoPath(mediaFile.absolutePath)
 }
 }, modifier = Modifier.fillMaxSize())
 DisposableEffect(Unit) { onDispose { view?.stopPlayback(); view?.setMediaController(null) } }
 if (ready) Button(onClick = { view?.let { if (it.isPlaying) it.pause() else it.start() } }, modifier = Modifier.align(Alignment.BottomCenter)) {
 Text(t("Play / pause", "Reproducir / pausar", "播放 / 暂停"))
 }
 }
 }
 }
 }
 FilledTonalButton(onClick = onDownload, modifier = Modifier.fillMaxWidth()) { Text(t("Download original", "Descargar original", "下载原文件")) }
 }
 }
 }
}
