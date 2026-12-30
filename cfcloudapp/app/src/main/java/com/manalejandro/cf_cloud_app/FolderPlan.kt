package com.manalejandro.cf_cloud_app

import android.content.ContentResolver
import android.net.Uri
import android.provider.DocumentsContract
import android.provider.OpenableColumns
import java.text.Normalizer

internal fun validCloudName(input: String): String {
 val name = Normalizer.normalize(input, Normalizer.Form.NFC)
 require(name.isNotEmpty() && name.trim() == name && name != "." && name != ".." && name.toByteArray(Charsets.UTF_8).size <= 180) { "invalid_name" }
 require(name.none { it in '\u0000'..'\u001f' || it in '\u007f'..'\u009f' || it in '\u202a'..'\u202e' || it in '\u2066'..'\u2069' || it == '/' || it == '\\' }) { "invalid_name" }
 return name
}
internal data class UploadNode(val path: List<String>, val uri: Uri?, val bytes: Long) {
 val folder get() = uri == null
}
internal fun validateUpload(nodes: List<UploadNode>, maxUpload: Long?, remaining: Long?) {
 require(nodes.size <= 2000) { "too_many_items" }
 val seen = mutableMapOf<List<String>, Boolean>()
 var total = 0L
 for (node in nodes) {
 require(node.path.isNotEmpty() && node.path.size <= 64 && node.path.all { validCloudName(it) == it }) { "invalid_name" }
 require(node.path.size == 1 || seen[node.path.dropLast(1)] == true) { "invalid_parent" }
 require(seen.put(node.path, node.folder) == null) { "name_taken" }
 if (!node.folder) {
 require(node.bytes in 0..9_999_999_999L && (maxUpload == null || node.bytes <= maxUpload)) { "too_large" }
 total = Math.addExact(total, node.bytes)
 }
 }
 require(remaining == null || total <= remaining) { "quota_exceeded" }
}
internal fun selectedFiles(resolver: ContentResolver, uris: List<Uri>): List<UploadNode> =
 uris.map { uri ->
 require(uri.scheme == ContentResolver.SCHEME_CONTENT) { "invalid_file" }
 resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { c ->
 require(c.moveToFirst() && !c.isNull(0) && !c.isNull(1)) { "length_required" }
 UploadNode(listOf(validCloudName(c.getString(0))), uri, c.getLong(1))
 } ?: error("invalid_file")
 }
internal fun selectedTree(resolver: ContentResolver, tree: Uri, checkActive: () -> Unit = {}): List<UploadNode> {
 require(tree.scheme == ContentResolver.SCHEME_CONTENT && DocumentsContract.isTreeUri(tree))
 val root = DocumentsContract.getTreeDocumentId(tree)
 val rootUri = DocumentsContract.buildDocumentUriUsingTree(tree, root)
 val rootName = resolver.query(rootUri, arrayOf(DocumentsContract.Document.COLUMN_DISPLAY_NAME), null, null, null)?.use { c ->
 require(c.moveToFirst() && !c.isNull(0)) { "invalid_name" }; validCloudName(c.getString(0))
 } ?: error("invalid_file")
 val output = mutableListOf(UploadNode(listOf(rootName), null, 0))
 val visited = mutableSetOf(root)
 fun visit(id: String, path: List<String>) {
 checkActive()
 require(path.size <= 64) { "too_many_items" }
 val children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, id)
 val cols = arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_MIME_TYPE, DocumentsContract.Document.COLUMN_SIZE)
 resolver.query(children, cols, null, null, null)?.use { c ->
 while (c.moveToNext()) {
 checkActive()
 require(output.size < 2000 && path.size < 64) { "too_many_items" }
 val child = c.getString(0)
 val childPath = path + validCloudName(c.getString(1))
 val directory = c.getString(2) == DocumentsContract.Document.MIME_TYPE_DIR
 if (directory) {
 require(visited.add(child)) { "invalid_tree" }
 output.add(UploadNode(childPath, null, 0))
 visit(child, childPath)
 } else {
 require(!c.isNull(3)) { "length_required" }
 output.add(UploadNode(childPath, DocumentsContract.buildDocumentUriUsingTree(tree, child), c.getLong(3)))
 }
 }
 } ?: error("invalid_file")
 }
 visit(root, listOf(rootName))
 return output
}
