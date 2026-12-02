package com.noinfoteam.noinfoassistant.ui.chat

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.noinfoteam.noinfoassistant.data.api.ConversationDto
import com.noinfoteam.noinfoassistant.data.local.ChatMessageEntity
import com.noinfoteam.noinfoassistant.data.repository.NoInfoRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class NoInfoViewModel(application: Application) : AndroidViewModel(application) {

    private val repository = NoInfoRepository(application)

    private val _conversations = MutableStateFlow<List<ConversationDto>>(emptyList())
    val conversations: StateFlow<List<ConversationDto>> = _conversations.asStateFlow()

    private val _messages = MutableStateFlow<List<ChatMessageEntity>>(emptyList())
    val messages: StateFlow<List<ChatMessageEntity>> = _messages.asStateFlow()

    private val _busy = MutableStateFlow(false)
    val busy: StateFlow<Boolean> = _busy.asStateFlow()

    init {
        refreshConversations()
    }

    fun refreshConversations() {
        viewModelScope.launch {
            _conversations.value = repository.listConversations()
        }
    }

    fun createConversation(onCreated: (ConversationDto) -> Unit) {
        viewModelScope.launch {
            val conversation = repository.createConversation()
            if (conversation != null) {
                _conversations.value = listOf(conversation)
                onCreated(conversation)
            }
        }
    }

    fun sendMessage(conversationId: String, content: String) {
        viewModelScope.launch {
            _busy.value = true
            val response = repository.sendMessage(conversationId = conversationId, content = content)
            _busy.value = false
            if (response != null) {
                // Local Room cache is refreshed through the repository flow.
                _messages.value = emptyList()
            }
        }
    }

    fun observeMessages(conversationId: String): StateFlow<List<ChatMessageEntity>> =
        repository.messagesFor(conversationId).stateIn(
            scope = viewModelScope,
            started = kotlinx.coroutines.flow.SharingStarted.WhileSubscribed(5_000),
            initialValue = emptyList(),
        )
}
