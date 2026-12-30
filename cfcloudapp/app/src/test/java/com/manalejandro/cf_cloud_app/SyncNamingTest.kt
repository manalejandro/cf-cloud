package com.manalejandro.cf_cloud_app

import org.junit.Test
import org.junit.Assert.*
import java.security.MessageDigest

class SyncNamingTest {
 private fun hash(s:String)=digestHex(MessageDigest.getInstance("SHA-256").digest(s.toByteArray()))
 @Test fun hashKnownVector() {
 assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",hash("abc"))
 }
 @Test fun sameLengthChangesGetDifferentVersionNames() {
 val a=versionName("image.jpg",hash("abc"))
 val b=versionName("image.jpg",hash("abd"))
 assertNotEquals(a,b)
 assertEquals(a,versionName("image.jpg",hash("abc")))
 assertTrue(a.endsWith(".jpg"))
 assertNotEquals("image.jpg",a)
 }
 @Test fun truncationKeepsValidUnicodeAndByteLimit() {
 val name="汉".repeat(58)+".jpg"
 val v=versionName(name,hash("abc"))
 assertTrue(v.toByteArray(Charsets.UTF_8).size<=180)
 assertTrue(v.endsWith(".jpg"))
 assertEquals(v,validCloudName(v))
 val emoji="😀".repeat(44)
 assertEquals(versionName(emoji,hash("abc")),validCloudName(versionName(emoji,hash("abc"))))
 }
 @Test fun hiddenAndOddNamesStayValid() {
 for(n in listOf(".env","..txt","a .jpg","file","a.b.c")){
 val v=versionName(n,hash("abc"))
 assertNotEquals(n,v)
 assertEquals(v,validCloudName(v))
 }
 }
 @Test fun doesNotAcceptInvalidHashOrFilename() {
 assertThrows(IllegalArgumentException::class.java){versionName("a","bad")}
 assertThrows(IllegalArgumentException::class.java){versionName("../bad",hash("abc"))}
 }
}
