package com.manalejandro.cf_cloud_app

import android.content.Context
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import org.json.JSONObject

internal class InteractiveSession(context:Context, private val origin:String) {
 private val prefs=context.getSharedPreferences("cfcloud_ui_session_"+originKey(origin),Context.MODE_PRIVATE)
 private val alias="cfcloud-ui-auth-"+originKey(origin)
 private fun key(create:Boolean):SecretKey? {
 val ks=KeyStore.getInstance("AndroidKeyStore").apply{load(null)}
 val existing=ks.getKey(alias,null) as? SecretKey
 if(existing!=null||!create)return existing
 val spec=KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
 .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
 .setUserAuthenticationRequired(true)
 if(Build.VERSION.SDK_INT>=30)spec.setUserAuthenticationParameters(300,KeyProperties.AUTH_BIOMETRIC_STRONG or KeyProperties.AUTH_DEVICE_CREDENTIAL)
 else @Suppress("DEPRECATION") spec.setUserAuthenticationValidityDurationSeconds(300)
 return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore").apply{init(spec.build())}.generateKey()
 }
 fun save(account:String,cookie:String):Boolean {
 return runCatching{
 require(cookie.matches(Regex("__Host-cfcloud=[A-Za-z0-9._-]{1,4096}")))
 val cipher=Cipher.getInstance("AES/GCM/NoPadding")
 cipher.init(Cipher.ENCRYPT_MODE,requireNotNull(key(true)))
 cipher.updateAAD(origin.toByteArray(Charsets.UTF_8))
 val record=JSONObject().put("account",account).put("session",cookie).toString().toByteArray(Charsets.UTF_8)
 check(prefs.edit().putString("record",Base64.encodeToString(cipher.iv+cipher.doFinal(record),Base64.NO_WRAP)).commit())
 true
 }.getOrDefault(false)
 }
 fun load():Pair<String,String>? {
 return runCatching{
 val data=Base64.decode(prefs.getString("record",null)?:return null,Base64.NO_WRAP)
 require(data.size>28)
 val cipher=Cipher.getInstance("AES/GCM/NoPadding")
 cipher.init(Cipher.DECRYPT_MODE,requireNotNull(key(false)),GCMParameterSpec(128,data.copyOfRange(0,12)))
 cipher.updateAAD(origin.toByteArray(Charsets.UTF_8))
 val record=JSONObject(String(cipher.doFinal(data.copyOfRange(12,data.size)),Charsets.UTF_8))
 record.getString("account") to record.getString("session")
 }.getOrNull()
 }
 fun clear(){check(prefs.edit().remove("record").commit())}
}
