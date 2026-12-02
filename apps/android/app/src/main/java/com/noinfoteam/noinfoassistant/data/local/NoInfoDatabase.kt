package com.noinfoteam.noinfoassistant.data.local

import androidx.room.Database
import androidx.room.Entity
import androidx.room.PrimaryKey
import androidx.room.Room
import androidx.room.RoomDatabase

@Entity(tableName = "chat_messages")
data class ChatMessageEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0L,
    val conversationId: String,
    val role: String, // user | assistant | system
    val content: String,
    val createdAt: Long,
)

@Database(entities = [ChatMessageEntity::class], version = 1, exportSchema = false)
abstract class NoInfoDatabase : RoomDatabase() {
    abstract fun chatMessageDao(): ChatMessageDao

    companion object {
        @Volatile
        private var INSTANCE: NoInfoDatabase? = null

        fun getInstance(context: android.content.Context): NoInfoDatabase =
            INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    NoInfoDatabase::class.java,
                    "noinfoassistant.db",
                ).fallbackToDestructiveMigration().build().also { INSTANCE = it }
            }
    }
}
