package com.noinfoteam.noinfoassistant.data.local

import android.content.Context
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.first

val Context.noInfoPreferencesDataStore by preferencesDataStore("noinfoassistant_preferences")

private val BASE_URL_KEY = stringPreferencesKey("noinfo_base_url")

const val NOINFO_DEFAULT_BASE_URL = "http://127.0.0.1:3001/api/"

suspend fun getBaseUrl(context: Context): String =
    context.noInfoPreferencesDataStore.data.first()[BASE_URL_KEY] ?: NOINFO_DEFAULT_BASE_URL

suspend fun saveBaseUrl(context: Context, baseUrl: String) {
    context.noInfoPreferencesDataStore.edit { it[BASE_URL_KEY] = baseUrl }
}
