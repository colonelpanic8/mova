package com.colonelpanic.mova.wear

import androidx.wear.tiles.TileService
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMap
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.WearableListenerService

class ConfigListenerService : WearableListenerService() {
  override fun onDataChanged(dataEvents: DataEventBuffer) {
    try {
      dataEvents
        .filter { event ->
          event.type == DataEvent.TYPE_CHANGED
        }
        .forEach { event ->
          when (event.dataItem.uri.path) {
            CONFIG_PATH -> applyServerConfig(DataMapItem.fromDataItem(event.dataItem).dataMap)
            PIN_PRESETS_PATH -> applyPinPresets(DataMapItem.fromDataItem(event.dataItem).dataMap)
          }
        }
    } finally {
      dataEvents.release()
    }
  }

  private fun applyServerConfig(dataMap: DataMap) {
    if (!MovaWearStorage.applyServerConfig(this, dataMap)) return

    val updater = TileService.getUpdater(this)
    updater.requestUpdate(QuickCaptureTileService::class.java)
    updater.requestUpdate(AgendaTileService::class.java)
    if (dataMap.getBoolean("configured", false) && MovaWearStorage.getPendingTodos(this).isNotEmpty()) {
      val appContext = applicationContext
      Thread { PendingTodoSyncer.flush(appContext) }.start()
    }
  }

  private fun applyPinPresets(dataMap: DataMap) {
    val presets = dataMap.getString("presets")
    if (presets != null) {
      MovaWearStorage.savePinPresets(this, presets)
      TileService.getUpdater(this).requestUpdate(PinTileService::class.java)
    }
  }
}
