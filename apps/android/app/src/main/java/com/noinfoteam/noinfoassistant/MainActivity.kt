package com.noinfoteam.noinfoassistant

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.noinfoteam.noinfoassistant.ui.theme.NoInfoAppTheme
import com.noinfoteam.noinfoassistant.ui.chat.AssistantScreen

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            NoInfoAppTheme {
                AssistantScreen()
            }
        }
    }
}
