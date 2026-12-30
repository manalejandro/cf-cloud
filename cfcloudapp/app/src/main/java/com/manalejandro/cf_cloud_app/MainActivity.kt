package com.manalejandro.cf_cloud_app

import android.app.Activity
import android.app.KeyguardManager
import android.content.Intent
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.Bundle
import android.os.CancellationSignal
import android.provider.Settings
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.lifecycleScope
import com.manalejandro.cf_cloud_app.ui.theme.CfcloudappTheme
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.Locale

class MainActivity : ComponentActivity() {
 private lateinit var settings:ServerSettings
 private var origin by mutableStateOf<String?>(null)
 private var editing by mutableStateOf(false)
 private var unlocked by mutableStateOf(false)
 private var loaded by mutableStateOf(false)
 private var started by mutableStateOf(false)
 private var inFlight by mutableStateOf(false)
 private var attempted=false
 private var authError by mutableStateOf("")
 private var activeClient by mutableStateOf<CloudClient?>(null)
 private var signal:CancellationSignal?=null
 private val lang=Locale.getDefault().language
 private fun t(en:String,es:String,zh:String)=when(lang){"es"->es;"zh"->zh;else->en}
 private val credentials=registerForActivityResult(ActivityResultContracts.StartActivityForResult()){ result ->
 inFlight=false
 if(result.resultCode==Activity.RESULT_OK)acceptUnlock()
 else authError=t("Unlock canceled","Desbloqueo cancelado","解锁已取消")
 }
 private fun acceptUnlock(){
 inFlight=false
 if(origin!=null){
 unlocked=true;loaded=true;authError=""
 }
 }
 private fun requestUnlock(){
 if(inFlight||unlocked||origin==null||!started)return
 attempted=true;authError=""
 val manager=getSystemService(KeyguardManager::class.java)
 if(!manager.isDeviceSecure){
 authError=t("Configure a device PIN, pattern or password in Android security settings.","Configura un PIN, patrón o contraseña en los ajustes de seguridad de Android.","请先在 Android 安全设置中配置 PIN、图案或密码。")
 return
 }
 inFlight=true
 if(Build.VERSION.SDK_INT>=30){
 val cancellation=CancellationSignal();signal=cancellation
 try{
 BiometricPrompt.Builder(this)
 .setTitle(t("Unlock CF Cloud","Desbloquear CF Cloud","解锁 CF Cloud"))
 .setSubtitle(t("Use biometrics or your device lock","Usa biometría o bloqueo del dispositivo","使用生物识别或设备锁"))
 .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG or BiometricManager.Authenticators.DEVICE_CREDENTIAL)
 .build().authenticate(cancellation,mainExecutor,object:BiometricPrompt.AuthenticationCallback(){
 override fun onAuthenticationSucceeded(result:BiometricPrompt.AuthenticationResult){signal=null;acceptUnlock()}
 override fun onAuthenticationError(errorCode:Int,errString:CharSequence){signal=null;inFlight=false;authError=t("Unlock not completed","Desbloqueo no completado","未完成解锁")}
 })
 return
 }catch(_:Exception){signal=null;inFlight=false}
 }
 @Suppress("DEPRECATION")
 val intent=manager.createConfirmDeviceCredentialIntent(t("Unlock CF Cloud","Desbloquear CF Cloud","解锁 CF Cloud"),t("Verify your device lock","Verifica el bloqueo del dispositivo","验证设备锁"))
 if(intent!=null){inFlight=true;credentials.launch(intent)}else{inFlight=false;authError=t("Device security unavailable","Seguridad del dispositivo no disponible","设备安全功能不可用")}
 }
 override fun onStart(){super.onStart();started=true;if(!inFlight&&!unlocked)attempted=false}
 override fun onStop(){started=false;unlocked=false;if(!inFlight)attempted=false;super.onStop()}
 override fun onDestroy(){signal?.cancel();super.onDestroy()}
 override fun onCreate(savedInstanceState:Bundle?){
 super.onCreate(savedInstanceState)
 window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
 settings=ServerSettings(this)
 origin=settings.origin();activeClient=origin?.let{CloudClient(server=it)}
 editing=origin==null
 enableEdgeToEdge()
 setContent {
 CfcloudappTheme(dynamicColor=false){
 Scaffold(modifier=Modifier.fillMaxSize()){innerPadding->
 val focus=LocalFocusManager.current
 LaunchedEffect(started,unlocked,origin,editing){if(started&&!unlocked&&origin!=null&&!editing&&!attempted)requestUnlock();if(!unlocked)focus.clearFocus(force=true)}
 Box(Modifier.fillMaxSize().padding(innerPadding)){
 val client=activeClient
 if(loaded&&client!=null&&!editing){
 key(client.origin){
 val content=if(unlocked)Modifier.fillMaxSize() else Modifier.fillMaxSize().alpha(0f).clearAndSetSemantics{}
 CloudScreen(client,content,locked=!unlocked,onServerChange={if(unlocked){editing=true}})
 }
 }
 if(editing){
 ServerSetupScreen(origin,canCancel=origin!=null, onCancel={editing=false},onAccept={selected->
 val old=origin ?: CLOUD_ORIGIN
 if(old!=selected){
 val oldStore=SyncStore(applicationContext,old)
 oldStore.sessionAccount()?.let{oldStore.pause(it)}
 oldStore.clearSession();InteractiveSession(applicationContext,old).clear();SyncScheduler.stop(applicationContext)
 activeClient?.forget();loaded=false;unlocked=false;attempted=false
 }
 settings.set(selected)
 if(origin!=selected||activeClient==null){origin=selected;activeClient=CloudClient(server=selected)};editing=false
 },translate=::t)
 }else if(!unlocked){
 Surface(Modifier.fillMaxSize().clickable(enabled=true,onClick={}),color=MaterialTheme.colorScheme.background){
 Column(Modifier.fillMaxSize().padding(28.dp),verticalArrangement=Arrangement.Center,horizontalAlignment=Alignment.CenterHorizontally){
 BrandMark(92)
 Spacer(Modifier.height(20.dp))
 Text("CF Cloud",style=MaterialTheme.typography.headlineLarge)
 Text(t("Your private cloud is locked","Tu nube privada está bloqueada","你的私人云已锁定"),textAlign=TextAlign.Center)
 origin?.let{Text(it,style=MaterialTheme.typography.bodySmall,textAlign=TextAlign.Center)}
 Spacer(Modifier.height(20.dp))
 Button(onClick={requestUnlock()},enabled=!inFlight){Text(t("Unlock securely","Desbloquear de forma segura","安全解锁"))}
 if(authError.isNotBlank())Text(authError,color=MaterialTheme.colorScheme.error,textAlign=TextAlign.Center)
 TextButton(onClick={startActivity(Intent(Settings.ACTION_SECURITY_SETTINGS))},enabled=!inFlight){Text(t("Device security settings","Ajustes de seguridad","设备安全设置"))}
 }
 }
 BackHandler { finish() }
 }
 }
 }
 }
 }
 }
}

@Composable internal fun BrandMark(size:Int=44){Image(painterResource(R.drawable.cfcloud_logo),contentDescription="CF Cloud",modifier=Modifier.size(size.dp))}

@Composable
private fun ServerSetupScreen(current:String?,canCancel:Boolean,onCancel:()->Unit,onAccept:(String)->Unit,translate:(String,String,String)->String){
 var value by remember(current){mutableStateOf(current?:CLOUD_ORIGIN)}
 var busy by remember{mutableStateOf(false)}
 var message by remember{mutableStateOf("")}
 val scope=rememberCoroutineScope()
 Column(Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState()).padding(26.dp),verticalArrangement=Arrangement.Center,horizontalAlignment=Alignment.CenterHorizontally){
 BrandMark(96);Spacer(Modifier.height(18.dp))
 Text("CF Cloud",style=MaterialTheme.typography.headlineLarge,color=MaterialTheme.colorScheme.primary)
 Text(translate("Connect to your private cloud","Conecta con tu nube privada","连接你的私人云"),style=MaterialTheme.typography.titleMedium,textAlign=TextAlign.Center)
 Spacer(Modifier.height(22.dp))
 OutlinedTextField(value,{value=it;message=""},label={Text(translate("Server URL (HTTPS)","URL del servidor (HTTPS)","服务器网址 (HTTPS)"))},singleLine=true,enabled=!busy,modifier=Modifier.fillMaxWidth())
 Spacer(Modifier.height(12.dp))
Surface(
modifier=Modifier.fillMaxWidth(),
shape=MaterialTheme.shapes.medium,
color=MaterialTheme.colorScheme.primaryContainer,
contentColor=MaterialTheme.colorScheme.onPrimaryContainer
) {
Row(Modifier.padding(16.dp),horizontalArrangement=Arrangement.spacedBy(12.dp),verticalAlignment=Alignment.Top) {
Icon(painterResource(R.drawable.cloud_connection_lock),contentDescription=null,modifier=Modifier.size(24.dp),tint=MaterialTheme.colorScheme.onPrimaryContainer)
Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(5.dp)) {
Text(translate("Private connection","Conexión privada","私密连接"),style=MaterialTheme.typography.titleMedium)
Text(translate("Use only a trusted HTTPS server. Your session is encrypted and kept separate for each server.","Utiliza solo un servidor HTTPS de confianza. Tu sesión se guarda cifrada y separada por servidor.","仅使用可信的 HTTPS 服务器。会话加密保存，并按服务器隔离。"),style=MaterialTheme.typography.bodyMedium)
}
}
}
if(canCancel){
Spacer(Modifier.height(10.dp))
Surface(Modifier.fillMaxWidth(),shape=MaterialTheme.shapes.medium,color=MaterialTheme.colorScheme.surfaceVariant,contentColor=MaterialTheme.colorScheme.onSurfaceVariant){
Column(Modifier.padding(horizontal=16.dp,vertical=12.dp),verticalArrangement=Arrangement.spacedBy(4.dp)){
Text(translate("Switching servers","Cambio de servidor","更换服务器"),style=MaterialTheme.typography.labelLarge)
Text(translate("Changing servers stops synchronization for the previous server. You will need to sign in again.","Cambiar de servidor detiene la sincronización del anterior. Tendrás que acceder de nuevo.","更换服务器将停止原服务器同步，并需要重新登录。"),style=MaterialTheme.typography.bodyMedium)
}
}
}
 Spacer(Modifier.height(16.dp))
 if(busy)LinearProgressIndicator(Modifier.fillMaxWidth())
 Button(onClick={
 scope.launch{busy=true;message=""
 try{
 val selected=serverOrigin(value)
 val compatible=withContext(Dispatchers.IO){CloudClient(server=selected).probeServer()}
 require(compatible)
 onAccept(selected)
 }catch(_:Exception){message=translate("Cannot connect. Check the HTTPS address, certificate and CF Cloud service.","No se puede conectar. Comprueba la URL HTTPS, el certificado y el servicio CF Cloud.","无法连接，请检查 HTTPS 网址、证书与 CF Cloud 服务。")}
 finally{busy=false}
 }
 },enabled=!busy&&value.isNotBlank(),modifier=Modifier.fillMaxWidth().heightIn(min=52.dp)){Text(translate("Connect securely","Conectar de forma segura","安全连接"))}
 if(message.isNotEmpty())Text(message,color=MaterialTheme.colorScheme.error)
 if(canCancel)TextButton(onCancel,enabled=!busy){Text(translate("Cancel","Cancelar","取消"))}
 }
}
