package com.colonelpanic.mova.wear

import android.content.ComponentName
import android.os.Handler
import android.os.Looper
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.DeviceParametersBuilders.DeviceParameters
import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.DimensionBuilders.expand
import androidx.wear.protolayout.LayoutElementBuilders.Column
import androidx.wear.protolayout.LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER
import androidx.wear.protolayout.LayoutElementBuilders.Spacer
import androidx.wear.protolayout.ResourceBuilders.AndroidImageResourceByResId
import androidx.wear.protolayout.ResourceBuilders.ImageResource
import androidx.wear.protolayout.ResourceBuilders.Resources
import androidx.wear.protolayout.TimelineBuilders.Timeline
import androidx.wear.protolayout.material3.ButtonColors
import androidx.wear.protolayout.material3.ColorScheme
import androidx.wear.protolayout.material3.Typography.BODY_SMALL
import androidx.wear.protolayout.material3.buttonGroup
import androidx.wear.protolayout.material3.icon
import androidx.wear.protolayout.material3.iconButton
import androidx.wear.protolayout.material3.iconEdgeButton
import androidx.wear.protolayout.material3.materialScope
import androidx.wear.protolayout.material3.primaryLayout
import androidx.wear.protolayout.material3.text
import androidx.wear.protolayout.modifiers.LayoutModifier
import androidx.wear.protolayout.modifiers.clickable
import androidx.wear.protolayout.modifiers.contentDescription
import androidx.wear.protolayout.types.argb
import androidx.wear.protolayout.types.layoutString
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.RequestBuilders.ResourcesRequest
import androidx.wear.tiles.TileBuilders.Tile
import androidx.wear.tiles.TileService
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import java.util.concurrent.Executors

/**
 * Voice capture occupies the edge button. Pin and Sync share the main slot:
 * primaryLayout gives non-edge-button content in the bottom slot only 48% of
 * the screen width, too narrow for two minimum tap targets.
 */
class QuickCaptureTileService : TileService() {
  override fun onTileRequest(
    requestParams: RequestBuilders.TileRequest,
  ): ListenableFuture<Tile> {
    val configured = MovaWearStorage.getCredentials(this) != null
    if (configured && requestParams.currentState.lastClickableId == SYNC_CLICK_ID) {
      syncPendingTodos()
    }
    return Futures.immediateFuture(buildTile(requestParams.deviceConfiguration, configured))
  }

  private fun syncPendingTodos() {
    if (syncing) return
    syncing = true
    lastSyncResult = null

    // Return the tile immediately even when several capture requests are queued.
    val context = applicationContext
    syncExecutor.execute {
      val result = PendingTodoSyncer.flush(context, notifyTile = false)
      mainHandler.post {
        syncing = false
        lastSyncResult = result
        val updater = getUpdater(context)
        updater.requestUpdate(QuickCaptureTileService::class.java)
        if (result.errorMessage == null) {
          mainHandler.postDelayed({
            if (lastSyncResult === result) {
              lastSyncResult = null
              updater.requestUpdate(QuickCaptureTileService::class.java)
            }
          }, SYNC_CONFIRMATION_MS)
        }
      }
    }
  }

  private fun buildTile(
    deviceConfiguration: DeviceParameters,
    configured: Boolean,
  ): Tile {
    val pendingCount = MovaWearStorage.getPendingTodos(this).size
    val hasPending = configured && pendingCount > 0
    val syncResult = lastSyncResult?.takeIf {
      configured && (it.errorMessage == null || hasPending)
    }
    val title = when {
      configured && syncing -> "Syncing…"
      syncResult?.errorMessage != null -> syncResult.errorMessage
      syncResult == null -> "Mova"
      syncResult.syncedCount > 0 -> "Synced ✓"
      else -> "Up to date ✓"
    }
    val titleColor = when {
      syncResult?.errorMessage != null -> warning
      syncResult != null -> MOVA_COLOR_SCHEME.primary
      else -> MOVA_COLOR_SCHEME.onSurface
    }
    val caption = when {
      !configured -> "Open phone to sync"
      hasPending -> "$pendingCount queued"
      else -> "Add a todo"
    }
    val secondaryColors = ButtonColors(
      containerColor = MOVA_COLOR_SCHEME.secondaryContainer,
      iconColor = MOVA_COLOR_SCHEME.onSecondaryContainer,
    )

    val layout = materialScope(
      context = this,
      deviceConfiguration = deviceConfiguration,
      allowDynamicTheme = false,
      defaultColorScheme = MOVA_COLOR_SCHEME,
    ) {
      val voiceCaptureAction = clickable(
        action = ActionBuilders.launchAction(
          ComponentName(
            this@QuickCaptureTileService,
            VoiceCaptureActivity::class.java,
          ),
        ),
        id = "voice-capture",
      )
      val pinAction = clickable(
        action = ActionBuilders.launchAction(
          ComponentName(
            this@QuickCaptureTileService,
            PinArmActivity::class.java,
          ),
        ),
        id = "pin-arm",
      )
      val openAppAction = ActionBuilders.launchAction(
        ComponentName(
          this@QuickCaptureTileService,
          MainActivity::class.java,
        ),
      )
      val syncAction = if (configured) {
        clickable(ActionBuilders.LoadAction.Builder().build(), id = SYNC_CLICK_ID)
      } else {
        clickable(openAppAction, id = "sync-open-app")
      }

      primaryLayout(
        titleSlot = {
          text(
            title.layoutString,
            typography = BODY_SMALL,
            color = titleColor,
            maxLines = 1,
            modifier = LayoutModifier.clickable(clickable(openAppAction, id = "open-app")),
          )
        },
        mainSlot = {
          Column.Builder()
            .setWidth(expand())
            .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER)
            .addContent(
              text(
                caption.layoutString,
                typography = BODY_SMALL,
                color = if (hasPending) warning else MOVA_COLOR_SCHEME.onSurfaceVariant,
                maxLines = 1,
              ),
            )
            .addContent(Spacer.Builder().setHeight(dp(4f)).build())
            .addContent(
              buttonGroup(height = dp(48f)) {
                buttonGroupItem {
                  iconButton(
                    onClick = pinAction,
                    modifier = LayoutModifier.contentDescription("Pin a reminder"),
                    width = expand(),
                    height = expand(),
                    colors = secondaryColors,
                    iconContent = { icon(protoLayoutResourceId = PIN_ICON_ID) },
                  )
                }
                buttonGroupItem {
                  iconButton(
                    onClick = syncAction,
                    modifier = LayoutModifier.contentDescription(
                      if (configured) "Sync queued todos" else "Open Mova to sync settings",
                    ),
                    width = expand(),
                    height = expand(),
                    colors = if (hasPending) {
                      ButtonColors(
                        containerColor = warning,
                        iconColor = MOVA_COLOR_SCHEME.onPrimary,
                      )
                    } else {
                      secondaryColors
                    },
                    iconContent = { icon(protoLayoutResourceId = SYNC_ICON_ID) },
                  )
                }
              },
            )
            .build()
        },
        bottomSlot = {
          iconEdgeButton(
            onClick = voiceCaptureAction,
            modifier = LayoutModifier.contentDescription("Add a todo by voice"),
          ) {
            icon(protoLayoutResourceId = MIC_ICON_ID)
          }
        },
      )
    }

    return Tile.Builder()
      .setResourcesVersion(RESOURCES_VERSION)
      .setTileTimeline(Timeline.fromLayoutElement(layout))
      .build()
  }

  override fun onTileResourcesRequest(
    requestParams: ResourcesRequest,
  ): ListenableFuture<Resources> =
    Futures.immediateFuture(
      Resources.Builder()
        .setVersion(RESOURCES_VERSION)
        .addIdToImageMapping(
          MIC_ICON_ID,
          ImageResource.Builder()
            .setAndroidResourceByResId(
              AndroidImageResourceByResId.Builder()
                .setResourceId(R.drawable.ic_mic)
                .build(),
            )
            .build(),
        )
        .addIdToImageMapping(
          PIN_ICON_ID,
          ImageResource.Builder()
            .setAndroidResourceByResId(
              AndroidImageResourceByResId.Builder()
                .setResourceId(R.drawable.ic_pin)
                .build(),
            )
            .build(),
        )
        .addIdToImageMapping(
          SYNC_ICON_ID,
          ImageResource.Builder()
            .setAndroidResourceByResId(
              AndroidImageResourceByResId.Builder()
                .setResourceId(R.drawable.ic_sync)
                .build(),
            )
            .build(),
        )
        .build(),
    )

  private companion object {
    const val RESOURCES_VERSION = "5"
    const val MIC_ICON_ID = "mic"
    const val PIN_ICON_ID = "pin"
    const val SYNC_ICON_ID = "sync"
    const val SYNC_CLICK_ID = "sync-pending"
    const val SYNC_CONFIRMATION_MS = 4_000L

    private val warning = 0xFFF2B85C.toInt().argb
    private val syncExecutor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())
    private var syncing = false
    private var lastSyncResult: PendingSyncResult? = null

    // Teal-on-dark brand palette matching the watch app (see res/values/colors.xml).
    private val MOVA_COLOR_SCHEME = ColorScheme(
      primary = 0xFF80CBC4.toInt().argb,
      primaryDim = 0xFF5FB3AB.toInt().argb,
      primaryContainer = 0xFF80CBC4.toInt().argb,
      onPrimary = 0xFF0B141B.toInt().argb,
      onPrimaryContainer = 0xFF0B141B.toInt().argb,
      secondaryContainer = 0xFF243442.toInt().argb,
      onSecondaryContainer = 0xFFF6F8FA.toInt().argb,
      surfaceContainerLow = 0xFF1B2630.toInt().argb,
      surfaceContainer = 0xFF1B2630.toInt().argb,
      surfaceContainerHigh = 0xFF243442.toInt().argb,
      onSurface = 0xFFF6F8FA.toInt().argb,
      onSurfaceVariant = 0xFFB9C2CA.toInt().argb,
      outline = 0xFF37485A.toInt().argb,
      outlineVariant = 0xFF37485A.toInt().argb,
      background = 0xFF101820.toInt().argb,
      onBackground = 0xFFF6F8FA.toInt().argb,
    )
  }
}
