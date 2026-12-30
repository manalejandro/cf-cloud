package com.manalejandro.cf_cloud_app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import android.os.Build

private val LightColorScheme = lightColorScheme(
primary = Color(0xFF116D70), onPrimary = Color.White,
primaryContainer = Color(0xFFE0F4EF), onPrimaryContainer = Color(0xFF104B4D),
secondary = Color(0xFF365B70), onSecondary = Color.White,
secondaryContainer = Color(0xFFE3EDF4), onSecondaryContainer = Color(0xFF102D46),
tertiary = Color(0xFF526878), onTertiary = Color.White,
background = Color(0xFFF2F6F7), onBackground = Color(0xFF102D46),
surface = Color.White, onSurface = Color(0xFF102D46),
surfaceVariant = Color(0xFFE7EFF1), onSurfaceVariant = Color(0xFF526878),
outline = Color(0xFF728995), outlineVariant = Color(0xFFD7E2E6),
error = Color(0xFFB3263E), onError = Color.White
)

private val DarkColorScheme = darkColorScheme(
primary = Color(0xFF78DCCC), onPrimary = Color(0xFF063E40),
primaryContainer = Color(0xFF164C50), onPrimaryContainer = Color(0xFFCEF5ED),
secondary = Color(0xFFB3D3E5), onSecondary = Color(0xFF163C52),
secondaryContainer = Color(0xFF28485C), onSecondaryContainer = Color(0xFFE7FAFF),
tertiary = Color(0xFFB9CDD7), onTertiary = Color(0xFF233F50),
background = Color(0xFF0C2232), onBackground = Color(0xFFE7FAFF),
surface = Color(0xFF132D3F), onSurface = Color(0xFFE7FAFF),
surfaceVariant = Color(0xFF254255), onSurfaceVariant = Color(0xFFC1D5DE),
outline = Color(0xFF8DA8B7), outlineVariant = Color(0xFF3B5868),
error = Color(0xFFFFB3BE), onError = Color(0xFF64152B)
)

private val CloudShapes = Shapes(
small = RoundedCornerShape(10.dp), medium = RoundedCornerShape(14.dp),
large = RoundedCornerShape(20.dp), extraLarge = RoundedCornerShape(24.dp)
)

@Composable
fun CfcloudappTheme(
darkTheme: Boolean = isSystemInDarkTheme(),
dynamicColor: Boolean = false,
content: @Composable () -> Unit
) {
val colorScheme = when {
dynamicColor && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
val context = LocalContext.current
if (darkTheme) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
}
darkTheme -> DarkColorScheme
else -> LightColorScheme
}
MaterialTheme(colorScheme = colorScheme, typography = Typography, shapes = CloudShapes, content = content)
}
