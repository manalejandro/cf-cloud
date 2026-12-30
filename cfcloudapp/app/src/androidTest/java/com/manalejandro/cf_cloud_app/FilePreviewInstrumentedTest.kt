package com.manalejandro.cf_cloud_app

import android.graphics.Color
import android.graphics.pdf.PdfDocument
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

@RunWith(AndroidJUnit4::class)
class FilePreviewInstrumentedTest {
 @Test fun pdfPagesRenderDifferentColors() {
 val ctx = InstrumentationRegistry.getInstrumentation().targetContext
 val file = File.createTempFile("preview-test-", ".pdf", ctx.cacheDir)
 try {
 val document = PdfDocument()
 try {
 listOf(Color.RED, Color.BLUE).forEachIndexed { index, color ->
 val page = document.startPage(PdfDocument.PageInfo.Builder(200, 300, index + 1).create())
 page.canvas.drawColor(color)
 document.finishPage(page)
 }
 file.outputStream().use { document.writeTo(it) }
 } finally { document.close() }
 assertEquals(2, pdfPageCount(file))
 repeat(2) { index ->
 val bitmap = readPdfPage(file, index)
 try {
 val pixel = bitmap.getPixel(bitmap.width / 2, bitmap.height / 2)
 assertEquals(if (index == 0) Color.RED else Color.BLUE, pixel)
 } finally { bitmap.recycle() }
 }
 } finally { file.delete() }
 }
}
