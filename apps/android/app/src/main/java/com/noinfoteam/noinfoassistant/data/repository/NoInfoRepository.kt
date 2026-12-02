package com.noinfoteam.noinfoassistant.data.repository

import android.content.Context
import com.noinfoteam.noinfoassistant.data.api.ChatRequest
import com.noinfoteam.noinfoassistant.data.api.ChatResponseDto
import com.noinfoteam.noinfoassistant.data.api.ConversationDto
import com.noinfoteam.noinfoassistant.data.api.CreateConversationRequest
import com.noinfoteam.noinfoassistant.data.api.NoInfoApi
import com.noinfoteam.noinfoassistant.data.local.ChatMessageEntity
import com.noinfoteam.noinfoassistant.data.local.NoInfoDatabase
import com.noinfoteam.noinfoassistant.data.local.getBaseUrl
import com.noinfoteam.noinfoassistant.data.local.saveBaseUrl
import com.google.gson.GsonBuilder
import okhttp3.OkHttpClient
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.runBlocking
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.Response
import java.util.concurrent.TimeUnit

class NoInfoRepository(context: Context) {

    private val api: NoInfoApi = Retrofit.Builder()
        .baseUrl(runBlocking { getBaseUrl(context) })
        .client(
            OkHttpClient.Builder()
                .connectTimeout(15, TimeUnit.SECONDS)
                .readTimeout(60, TimeUnit.SECONDS)
                .build(),
        )
        .addConverterFactory(GsonConverterFactory.create(GsonBuilder().setLenient().create()))
        .build()
        .create(NoInfoApi::class.java)

    private val database: NoInfoDatabase = NoInfoDatabase.getInstance(context)

    fun messagesFor(conversationId: String): Flow<List<ChatMessageEntity>> =
        database.chatMessageDao().observeConversation(conversationId)

    suspend fun listConversations(): List<ConversationDto> = runBlocking {
        val response = api.listConversations()
        if (response.isSuccessful) response.body()?.filter { !it.isArchived } ?: emptyList() else emptyList()
    }

    suspend fun createConversation(): ConversationDto? = runBlocking {
        val response = api.createConversation(CreateConversationRequest())
        if (response.isSuccessful) response.body() else null
    }

    suspend fun getConversation(conversationId: String): ConversationDto? = runBlocking {
        val response = api.getConversation(conversationId)
        if (response.isSuccessful) response.body() else null
    }

    suspend fun sendMessage(conversationId: String, content: String): ChatResponseDto? = runBlocking {
        val conversation = getConversation(conversationId) ?: return@runBlocking null
        val response = api.sendMessage(
            id = conversationId,
            body = ChatRequest(
                content = content,
                stream = false,
                providerId = conversation.providerId,
                modelId = conversation.modelId,
            ),
        )
        if (response.isSuccessful) response.body() else null
    }
}
