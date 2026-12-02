package com.noinfoteam.noinfoassistant.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val NoInfoColorScheme = darkColorScheme(
    primary = Color(0xFF8B5CF6),
    secondary = Color(0xFF3B82F6),
    background = Color(0xFF07070D),
    surface = Color(0xFF121222),
)

@Composable
fun NoInfoAppTheme(
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = NoInfoColorScheme,
        content = content,
    )
}
