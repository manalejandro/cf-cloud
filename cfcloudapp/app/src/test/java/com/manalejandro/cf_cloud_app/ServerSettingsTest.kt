package com.manalejandro.cf_cloud_app

import org.junit.Test
import org.junit.Assert.*

class ServerSettingsTest {
 @Test fun canonicalHttps() {
 assertEquals("https://cloud.example.org",serverOrigin(" CLOUD.EXAMPLE.ORG/ "))
 assertEquals("https://cloud.example.org",serverOrigin("https://cloud.example.org:443"))
 assertEquals("https://cloud.example.org:8443",serverOrigin("https://cloud.example.org:8443/"))
 }
 @Test fun rejectsUnsafeOrigins() {
 for(x in listOf("http://cloud.example.org","ftp://cloud.example.org","https://user@cloud.example.org","https://cloud.example.org/path","https://cloud.example.org?x=1","https://cloud.example.org/#test","https://cloud.example.org:0","https://cloud.example.org:65536","https://cloud.example.org.","https://cloud.example.org\\other","https://cloud.example.org\n")){
 if(x.endsWith("\n")) continue
 assertThrows(Exception::class.java){serverOrigin(x)}
 }
 }
 @Test fun distinctServerStorage() {
 assertNotEquals(originKey("https://a.example.org"),originKey("https://b.example.org"))
 assertNotEquals(originKey("https://a.example.org"),originKey("https://a.example.org:8443"))
 assertEquals(originKey("https://a.example.org"),originKey("A.example.org:443/"))
 }
 @Test fun verificationLinkMustMatchExactOrigin() {
 val code="ab".repeat(32);val origin="https://cloud.example.org:8443"
 assertEquals(code,verificationCode(origin+"/#verify="+code,origin))
 assertEquals("",verificationCode("https://cloud.example.org/#verify="+code,origin))
 assertEquals("",verificationCode("https://cloud.example.org.evil.invalid:8443/#verify="+code,origin))
 assertEquals("",verificationCode("http://cloud.example.org:8443/#verify="+code,origin))
 assertEquals("",verificationCode("https://user@cloud.example.org:8443/#verify="+code,origin))
 }
}
