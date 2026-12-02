package com.noinfoteam.noinfoassistant.data.api

import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

data class ConversationDto(
    val id: String,
    val title: String,
    val mode: String,
    val providerId: String? = null,
    val modelId: String? = null,
    val isPinned: Boolean = false,
    val isFavorite: Boolean = false,
    val isArchived: Boolean = false,
    val createdAt: String,
    val updatedAt: String,
)

data class CreateConversationRequest(
    val title: String? = null,
    val mode: String? = null,
)

data class ChatRequest(
    val content: String,
    val stream: Boolean = false,
    val providerId: String? = null,
    val modelId: String? = null,
)

data class ChatResponseDto(
    val content: String,
    val provider: String? = null,
    val model: String? = null,
)

interface NoInfoApi {
    @GET("api/conversations")
    suspend fun listConversations(@Query("limit") limit: Int = 50): Response<List<ConversationDto>>

    @POST("api/conversations")
    suspend fun createConversation(@Body body: CreateConversationRequest): Response<ConversationDto>

    @GET("api/conversations/{id}")
    suspend fun getConversation(@Path("id") id: String): Response<ConversationDto>

    @POST("api/conversations/{id}/chat")
    suspend fun sendMessage(@Path("id") id: String, @Body body: ChatRequest): Response<ChatResponseDto>
}
