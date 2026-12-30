package com.manalejandro.cf_cloud_app

import org.junit.Test
import org.junit.Assert.*
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.IOException

class TransferTest {
 @Test fun exactTransferPreservesAllBytes() {
 val original=ByteArray(180003){(it*17).toByte()}
 val out=ByteArrayOutputStream()
 var last=0L
 copyExact(ByteArrayInputStream(original),out,original.size.toLong()){last=it}
 assertArrayEquals(original,out.toByteArray())
 assertEquals(original.size.toLong(),last)
 }
 @Test fun rejectsShortStream() {
 assertThrows(IOException::class.java){copyExact(ByteArrayInputStream(byteArrayOf(1)),ByteArrayOutputStream(),2){}}
 }
 @Test fun rejectsLongStream() {
 assertThrows(IOException::class.java){copyExact(ByteArrayInputStream(byteArrayOf(1,2)),ByteArrayOutputStream(),1){}}
 }
 @Test fun supportsEmptyFile() {
 val out=ByteArrayOutputStream()
 copyExact(ByteArrayInputStream(byteArrayOf()),out,0){}
 assertEquals(0,out.size())
 }
 @Test fun namesNormalizeAndRejectInvalidPaths() {
 assertEquals("é.txt",validCloudName("e\u0301.txt"))
 for (invalid in listOf("",".",".."," a","a ","a/b","a\\b","a\u0000b","a\u202eb","汉".repeat(61))) {
 assertThrows(IllegalArgumentException::class.java){validCloudName(invalid)}
 }
 assertEquals("汉".repeat(60),validCloudName("汉".repeat(60)))
 }
 @Test fun preservesNestedAndEmptyFolders() {
 validateUpload(listOf(UploadNode(listOf("Root"),null,0),UploadNode(listOf("Root","Empty"),null,0)),0,0)
 }
 @Test fun rejectsMissingParentDuplicateAndExcessiveDepth() {
 assertThrows(IllegalArgumentException::class.java){validateUpload(listOf(UploadNode(listOf("missing","child"),null,0)),null,null)}
 assertThrows(IllegalArgumentException::class.java){validateUpload(List(2){UploadNode(listOf("Root"),null,0)},null,null)}
 assertThrows(IllegalArgumentException::class.java){validateUpload(listOf(UploadNode(List(65){"root"},null,0)),null,null)}
 assertThrows(IllegalArgumentException::class.java){validateUpload(List(2001){UploadNode(listOf("folder"+it),null,0)},null,null)}
 }
 @Test fun verificationUsesActualEmailFragment() {
 val code = "ab".repeat(32)
 assertEquals(code, verificationCode(code))
 assertEquals(code, verificationCode("https://cf-cloud.manalejandro.com/#verify="+code))
 assertEquals(code, verificationCode("https://cf-cloud.manalejandro.com/?verify="+code))
 assertEquals("", verificationCode("https://example.invalid/#verify="+code))
 assertEquals("", verificationCode("https://cf-cloud.manalejandro.com.evil.invalid/#verify="+code))
 assertEquals("", verificationCode("https://cf-cloud.manalejandro.com/#verify=bad"))
 }
}