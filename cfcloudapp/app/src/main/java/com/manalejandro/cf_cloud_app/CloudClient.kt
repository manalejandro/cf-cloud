package com.manalejandro.cf_cloud_app

import org.json.JSONObject
import java.io.InputStream
import java.io.OutputStream
import java.io.IOException
import java.net.URL
import java.net.URLEncoder
import javax.net.ssl.HttpsURLConnection

internal const val CLOUD_ORIGIN = "https://cf-cloud.manalejandro.com"
internal class CloudFailure(val status: Int, val code: String) : IOException(code)
internal data class CloudUser(val username: String, val admin: Boolean, val id: String)
internal data class CloudItem(val id: String, val name: String, val size: Long, val folder: Boolean)
internal data class CloudListing(val items: List<CloudItem>, val usage: Long, val quota: Long?, val maxUpload: Long?, val canUpload: Boolean, val canDelete: Boolean, val nextOffset: Int?)

private fun JSONObject.nullLong(key: String) = if (isNull(key)) null else getLong(key)
private fun JSONObject.item() = CloudItem(getString("id"), getString("name"), getLong("size"), getString("kind") == "folder")
private fun encoded(value: String) = URLEncoder.encode(value, "UTF-8")
internal class CloudClient(private val network: android.net.Network? = null, server:String=CLOUD_ORIGIN) {
 val origin=serverOrigin(server)
 // The session stays in memory unless explicitly encrypted by the opt-in folder sync store.
 @Volatile private var cookie: String? = null
 fun sessionCookie(): String? = cookie
 fun restoreSession(value: String) {
 require(value.matches(Regex("__Host-cfcloud=[A-Za-z0-9._-]{1,4096}")))
 cookie = value
 }
 fun forget() { cookie = null }
 private fun connect(path: String, method: String): HttpsURLConnection {
 require(path.startsWith("/api/") && !path.contains('\n') && !path.contains('\r'))
 return ((network?.openConnection(URL(origin + path)) ?: URL(origin + path).openConnection()) as HttpsURLConnection).apply {
 instanceFollowRedirects = false
 requestMethod = method
 connectTimeout = 15000
 readTimeout = 90000
 useCaches = false
 setRequestProperty("Accept", "application/json")
 setRequestProperty("Origin", origin)
 cookie?.let { setRequestProperty("Cookie", it) }
 }
 }
 private fun checked(c: HttpsURLConnection): Int {
 val status = c.responseCode
 if (status !in 200..299) {
 val error = c.errorStream?.use { stream ->
 val bytes = ByteArray(4096)
 var total = 0
 while (total < bytes.size) {
 val n = stream.read(bytes, total, bytes.size - total)
 if (n <= 0) break
 total += n
 }
 runCatching { JSONObject(String(bytes, 0, total, Charsets.UTF_8)).optString("error") }.getOrNull()
 }
 if (status == 401) forget()
 throw CloudFailure(status, error?.takeIf { it.matches(Regex("[a-z_]{1,60}")) } ?: "http_error")
 }
 c.headerFields.entries.filter { it.key?.equals("Set-Cookie", true) == true }.flatMap { it.value }.forEach { header ->
 val first = header.substringBefore(';')
 if (first.startsWith("__Host-cfcloud=")) {
 val value = first.substringAfter('=')
 if (value.isEmpty()) forget()
 else if (value.matches(Regex("[A-Za-z0-9._-]{1,4096}")) && header.contains("; Secure", true) && header.contains("; HttpOnly", true)) cookie = first
 }
 }
 return status
 }
 private fun json(c: HttpsURLConnection): JSONObject {
 if (checked(c) == 204) return JSONObject()
 return c.inputStream.bufferedReader(Charsets.UTF_8).use { JSONObject(it.readText()) }
 }
 private fun request(path: String, method: String = "GET", data: JSONObject? = null): JSONObject {
 val c = connect(path, method)
 try {
 if (data != null) {
 val b = data.toString().toByteArray(Charsets.UTF_8)
 c.doOutput = true
 c.setRequestProperty("Content-Type", "application/json")
 c.setFixedLengthStreamingMode(b.size)
 c.outputStream.use { it.write(b) }
 }
 return json(c)
 } finally { c.disconnect() }
 }
 fun authenticate(action: String, email: String, password: String, token: String, locale: String): CloudUser? {
 val r = request("/api/auth", "POST", JSONObject().put("action", action).put("email", email).put("password", password).put("token", token).put("locale", locale))
 return r.optJSONObject("user")?.let { CloudUser(it.getString("username"), it.getBoolean("admin"), it.getString("id")) }
 }
 fun probeServer():Boolean {require(cookie==null);val r=request("/api/auth");forget();return r.has("user")&&r.isNull("user")}
 fun currentUser(): CloudUser? = request("/api/auth").optJSONObject("user")?.let { CloudUser(it.getString("username"), it.getBoolean("admin"), it.getString("id")) }
 fun logout() { request("/api/auth", "POST", JSONObject().put("action", "logout")); forget() }
 fun listing(parent: String?, offset: Int = 0): CloudListing {
 val r = request("/api/files?parent=" + encoded(parent.orEmpty()) + "&offset=" + offset)
 val a = r.getJSONArray("items")
 return CloudListing(List(a.length()) { a.getJSONObject(it).item() }, r.getLong("usage"), r.nullLong("quota"), r.nullLong("maxUpload"), r.getBoolean("canUpload"), r.getBoolean("canDelete"), if (r.isNull("nextOffset")) null else r.getInt("nextOffset"))
 }
 fun folder(name: String, parent: String?): CloudItem =
 request("/api/folders", "POST", JSONObject().put("name", validCloudName(name)).put("parent", parent ?: JSONObject.NULL)).getJSONObject("item").item()
 fun rename(id: String, name: String) { request("/api/files/" + encoded(id), "PATCH", JSONObject().put("name", validCloudName(name))) }
 fun delete(id: String) { request("/api/files/" + encoded(id), "DELETE") }
 fun createShare(id: String, seconds: Int): String =
 request("/api/shares", "POST", JSONObject().put("action", "create").put("entry", id).put("seconds", seconds)).getString("url")
 fun shares(id: String): List<Pair<String, Long>> {
 val a = request("/api/shares?entry=" + encoded(id)).getJSONArray("shares")
 return List(a.length()) { i -> a.getJSONObject(i).let { it.getString("id") to it.getLong("expires") } }
 }
 fun revokeShare(id: String) { request("/api/shares", "POST", JSONObject().put("action", "revoke").put("id", id)) }
 fun upload(name: String, parent: String?, size: Long, source: InputStream, progress: (Long) -> Unit): CloudItem {
 require(size in 0..9_999_999_999L)
 val c = connect("/api/files?name=" + encoded(validCloudName(name)) + "&parent=" + encoded(parent.orEmpty()), "POST")
 try {
 c.doOutput = true
 c.setRequestProperty("Content-Type", "application/octet-stream")
 c.setRequestProperty("X-Upload-Size", size.toString())
 c.setFixedLengthStreamingMode(size)
 c.outputStream.use { copyExact(source, it, size, progress) }
 return json(c).getJSONObject("item").item()
 } finally { c.disconnect() }
 }
 fun download(item: CloudItem, sink: OutputStream, progress: (Long) -> Unit) {
 require(!item.folder)
 val c = connect("/api/files/" + encoded(item.id), "GET")
 try {
 checked(c)
 c.inputStream.use { copyExact(it, sink, item.size, progress) }
 } finally { c.disconnect() }
 }
}
internal fun copyExact(source: InputStream, sink: OutputStream, expected: Long, progress: (Long) -> Unit) {
 require(expected >= 0)
 val buffer = ByteArray(64 * 1024)
 var total = 0L
 while (true) {
 val n = source.read(buffer)
 if (n < 0) break
 if (n == 0) continue
 if (n > expected - total) throw IOException("length_mismatch")
 sink.write(buffer, 0, n)
 total += n
 progress(total)
 }
 if (total != expected) throw IOException("length_mismatch")
}

internal fun verificationCode(input: String, origin:String=CLOUD_ORIGIN): String {
 val raw = input.trim()
 val hex = Regex("[a-f0-9]{64}")
 if (hex.matches(raw)) return raw
 val uri = runCatching { java.net.URI(raw) }.getOrNull() ?: return ""
 val linkOrigin=runCatching{serverOrigin(java.net.URI(uri.scheme,uri.rawAuthority,null,null,null).toString())}.getOrNull()
 if(linkOrigin!=serverOrigin(origin)||uri.userInfo!=null)return ""
 val fragment = uri.rawFragment.orEmpty()
 val query = uri.rawQuery.orEmpty()
 val value = (fragment.split('&') + query.split('&')).firstOrNull { it.startsWith("verify=") || it.startsWith("token=") }?.substringAfter('=') ?: return ""
 return value.takeIf { hex.matches(it) }.orEmpty()
}
