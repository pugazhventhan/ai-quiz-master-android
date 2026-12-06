package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.example.ui.navigation.AppNavigation
import com.example.ui.theme.AIQuizMasterTheme
import com.example.util.i18n.LanguageManager

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        LanguageManager.initialize(applicationContext)
        enableEdgeToEdge()
        setContent {
            AIQuizMasterTheme {
                AppNavigation()
            }
        }
    }
}
