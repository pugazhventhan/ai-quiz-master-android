package com.example

import android.app.Application
import com.example.data.local.AppDatabase
import com.example.util.FirebaseHealthManager
import com.google.firebase.FirebaseApp
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class QuizMasterApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        // 1. Initialize Firebase Core SDK
        try {
            FirebaseApp.initializeApp(this)
        } catch (_: Throwable) {}

        // 2. Pre-initialize Room Database singleton with fallbackToDestructiveMigration
        try {
            AppDatabase.getDatabase(this)
        } catch (_: Throwable) {}

        // 3. Perform initial Firebase health check asynchronously
        try {
            CoroutineScope(Dispatchers.IO).launch {
                FirebaseHealthManager.performHealthCheck(this@QuizMasterApplication)
            }
        } catch (_: Throwable) {}
    }
}
