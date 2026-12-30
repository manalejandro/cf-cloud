package com.manalejandro.cf_cloud_app

import android.content.Context
import java.net.URI
import java.util.Locale
import java.security.MessageDigest

internal fun serverOrigin(input:String):String {
 val text=input.trim()
 require(text.length in 1..512 && text.none{it.isWhitespace()||it.isISOControl()||it=='\\'}){"invalid_server"}
 val uri=URI(if(text.contains("://"))text else "https://"+text)
 require(uri.scheme.equals("https",true)&&uri.host!=null&&uri.rawUserInfo==null&&uri.rawQuery==null&&uri.rawFragment==null&&(uri.rawPath.isNullOrEmpty()||uri.rawPath=="/")&&uri.port in -1..65535&&uri.port!=0){"invalid_server"}
 val host=uri.host.lowercase(Locale.ROOT)
 require(!host.endsWith(".") && !host.contains('%')){"invalid_server"}
 val port=if(uri.port==-1||uri.port==443)"" else ":"+uri.port
 return "https://"+host+port
}
internal fun originKey(origin:String):String = digestHex(MessageDigest.getInstance("SHA-256").digest(serverOrigin(origin).toByteArray(Charsets.UTF_8)))
internal class ServerSettings(context:Context) {
 private val prefs=context.getSharedPreferences("cfcloud_server_profile",Context.MODE_PRIVATE)
 fun origin():String?=prefs.getString("origin",null)?.let{runCatching{serverOrigin(it)}.getOrNull()}
 fun set(origin:String){check(prefs.edit().putString("origin",serverOrigin(origin)).commit())}
}
