package com.manalejandro.cf_cloud_app

import org.junit.Assert.*
import org.junit.Test

class FilePreviewTest {
 @Test fun formatsAreExplicitAndCaseInsensitive() {
 assertEquals(PreviewKind.PDF, previewKind("report.PDF"))
 assertEquals(PreviewKind.IMAGE, previewKind("foto.JPG"))
 assertEquals(PreviewKind.TEXT, previewKind("notes.md"))
 assertEquals(PreviewKind.TEXT, previewKind("page.html"))
 assertEquals(PreviewKind.MEDIA, previewKind("movie.mp4"))
 assertEquals(PreviewKind.UNSUPPORTED, previewKind("file.pdf.exe"))
 assertEquals(PreviewKind.UNSUPPORTED, previewKind("archive.zip"))
 assertEquals(PreviewKind.UNSUPPORTED, previewKind("noextension"))
 }

 @Test fun sizesAreBounded() {
 assertTrue(previewAllowed(PreviewKind.PDF, PREVIEW_LIMIT))
 assertFalse(previewAllowed(PreviewKind.PDF, PREVIEW_LIMIT + 1))
 assertTrue(previewAllowed(PreviewKind.TEXT, TEXT_PREVIEW_LIMIT))
 assertFalse(previewAllowed(PreviewKind.TEXT, TEXT_PREVIEW_LIMIT + 1))
 assertFalse(previewAllowed(PreviewKind.IMAGE, -1))
 assertFalse(previewAllowed(PreviewKind.UNSUPPORTED, 1))
 }

 @Test fun bitmapDimensionsAreBounded() {
 for ((w,h) in listOf(1 to 1, 20000 to 10000, 1200 to 1800, 100000 to 1)) {
 val (x,y) = previewDimensions(w,h)
 assertTrue(x in 1..2048 && y in 1..2048 && x.toLong()*y <= 3_000_000L)
 }
 }
}
