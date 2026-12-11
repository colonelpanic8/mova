package com.colonelpanic.mova.wear

import android.content.Context
import androidx.wear.tiles.TileService

data class PendingSyncResult(
  val syncedCount: Int,
  val remainingCount: Int,
  val errorMessage: String? = null,
) {
  val allSynced: Boolean
    get() = errorMessage == null && remainingCount == 0
}

/**
 * Serializes queue drains across the tile, watch app, and data-layer listener.
 */
object PendingTodoSyncer {
  private val lock = Any()

  fun flush(
    context: Context,
    notifyTile: Boolean = true,
  ): PendingSyncResult = synchronized(lock) {
    val appContext = context.applicationContext
    val pending = MovaWearStorage.getPendingTodos(appContext)
    if (pending.isEmpty()) {
      return PendingSyncResult(syncedCount = 0, remainingCount = 0)
    }

    val credentials = MovaWearStorage.getCredentials(appContext)
      ?: return PendingSyncResult(
        syncedCount = 0,
        remainingCount = pending.size,
        errorMessage = "Open phone to sync",
      )

    val result = flushWith(
      pending = pending,
      send = { todo ->
        if (MovaWearStorage.getCredentials(appContext) == credentials) {
          CaptureClient.capture(credentials, todo.text)
        } else {
          CaptureResult(false, "Settings changed")
        }
      },
      onSynced = { todo -> MovaWearStorage.removePendingTodo(appContext, todo) },
    )

    if (notifyTile && result.syncedCount > 0) {
      TileService.getUpdater(appContext)
        .requestUpdate(QuickCaptureTileService::class.java)
    }

    result
  }

  internal fun flushWith(
    pending: List<PendingTodo>,
    send: (PendingTodo) -> CaptureResult,
    onSynced: (PendingTodo) -> Unit,
  ): PendingSyncResult {
    var synced = 0
    for ((index, todo) in pending.withIndex()) {
      val result = send(todo)
      if (result.success) {
        onSynced(todo)
        synced += 1
      } else {
        return PendingSyncResult(
          syncedCount = synced,
          remainingCount = pending.size - index,
          errorMessage = result.message,
        )
      }
    }

    return PendingSyncResult(
      syncedCount = synced,
      remainingCount = 0,
    )
  }
}
