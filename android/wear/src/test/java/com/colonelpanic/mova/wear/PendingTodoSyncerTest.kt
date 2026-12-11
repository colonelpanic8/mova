package com.colonelpanic.mova.wear

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PendingTodoSyncerTest {
  @Test
  fun `flushes all pending todos in order`() {
    val pending = listOf(
      PendingTodo("Buy milk", 100L),
      PendingTodo("Call dentist", 200L),
    )
    val sent = mutableListOf<String>()
    val removed = mutableListOf<Long>()

    val result = PendingTodoSyncer.flushWith(
      pending = pending,
      send = { todo ->
        sent.add(todo.text)
        CaptureResult(true, "Captured")
      },
      onSynced = { todo ->
        removed.add(todo.timestamp)
      },
    )

    assertTrue(result.allSynced)
    assertEquals(2, result.syncedCount)
    assertEquals(0, result.remainingCount)
    assertNull(result.errorMessage)
    assertEquals(listOf("Buy milk", "Call dentist"), sent)
    assertEquals(listOf(100L, 200L), removed)
  }

  @Test
  fun `stops on first failure and preserves remaining items`() {
    val pending = listOf(
      PendingTodo("First", 100L),
      PendingTodo("Second", 200L),
      PendingTodo("Third", 300L),
    )
    val sent = mutableListOf<String>()
    val removed = mutableListOf<Long>()

    val result = PendingTodoSyncer.flushWith(
      pending = pending,
      send = { todo ->
        sent.add(todo.text)
        if (todo.timestamp == 200L) {
          CaptureResult(false, "Network error")
        } else {
          CaptureResult(true, "Captured")
        }
      },
      onSynced = { todo ->
        removed.add(todo.timestamp)
      },
    )

    assertFalse(result.allSynced)
    assertEquals(1, result.syncedCount)
    assertEquals(2, result.remainingCount)
    assertEquals("Network error", result.errorMessage)
    assertEquals(listOf("First", "Second"), sent)
    assertEquals(listOf(100L), removed)
  }

  @Test
  fun `handles empty pending list`() {
    var calls = 0
    val result = PendingTodoSyncer.flushWith(
      pending = emptyList(),
      send = {
        calls += 1
        CaptureResult(true, "Captured")
      },
      onSynced = {},
    )

    assertTrue(result.allSynced)
    assertEquals(0, result.syncedCount)
    assertEquals(0, result.remainingCount)
    assertNull(result.errorMessage)
    assertEquals(0, calls)
  }
}
