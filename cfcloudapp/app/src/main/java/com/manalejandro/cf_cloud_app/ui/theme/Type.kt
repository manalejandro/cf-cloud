package com.manalejandro.cf_cloud_app.ui.theme

import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

private fun style(size: Int, line: Int, weight: FontWeight = FontWeight.Normal) = TextStyle(
fontFamily = FontFamily.Default, fontWeight = weight, fontSize = size.sp, lineHeight = line.sp
)

val Typography = Typography(
headlineLarge = style(34, 41, FontWeight.Bold),
headlineMedium = style(28, 35, FontWeight.SemiBold),
headlineSmall = style(24, 31, FontWeight.SemiBold),
titleLarge = style(22, 28, FontWeight.SemiBold),
titleMedium = style(17, 24, FontWeight.SemiBold),
bodyLarge = style(16, 24),
bodyMedium = style(14, 21),
bodySmall = style(13, 19),
labelLarge = style(14, 20, FontWeight.Medium),
labelMedium = style(13, 18, FontWeight.Medium),
labelSmall = style(12, 16, FontWeight.Medium)
)
