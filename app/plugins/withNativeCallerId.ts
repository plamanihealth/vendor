/// <reference types="node" />
import fs from 'fs';
import path from 'path';
import {
  AndroidConfig,
  type ConfigPlugin,
  withAndroidManifest,
  withDangerousMod,
  withEntitlementsPlist,
  withMainApplication,
  withXcodeProject,
} from 'expo/config-plugins';

const APP_GROUP_ID = 'group.com.plamani.vendor';
const IOS_EXTENSION_NAME = 'VendorCallDirectoryExtension';

const OVERLAY_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/overlay_root"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:layout_marginStart="16dp"
    android:layout_marginEnd="16dp"
    android:background="@drawable/overlay_vendor_card_bg"
    android:elevation="12dp"
    android:orientation="vertical"
    android:padding="16dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <TextView
            android:id="@+id/overlay_badge"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:background="@drawable/overlay_badge_bg"
            android:paddingStart="10dp"
            android:paddingTop="4dp"
            android:paddingEnd="10dp"
            android:paddingBottom="4dp"
            android:text="PLAMANI"
            android:textColor="#0F4C81"
            android:textSize="11sp"
            android:textStyle="bold" />

        <Space
            android:layout_width="0dp"
            android:layout_height="1dp"
            android:layout_weight="1" />

        <TextView
            android:id="@+id/overlay_dismiss"
            android:layout_width="32dp"
            android:layout_height="32dp"
            android:gravity="center"
            android:text="✕"
            android:textColor="#64748B"
            android:textSize="16sp"
            android:textStyle="bold" />
    </LinearLayout>

    <TextView
        android:id="@+id/overlay_vendor_name"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="10dp"
        android:ellipsize="end"
        android:maxLines="1"
        android:textColor="#0F172A"
        android:textSize="19sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/overlay_vendor_meta"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="2dp"
        android:ellipsize="end"
        android:maxLines="1"
        android:textColor="#475569"
        android:textSize="13sp" />

    <TextView
        android:id="@+id/overlay_last_note"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="10dp"
        android:background="#F8FAFC"
        android:ellipsize="end"
        android:maxLines="2"
        android:padding="10dp"
        android:textColor="#1E293B"
        android:textSize="13sp" />
</LinearLayout>
`;

const OVERLAY_CARD_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#FFFFFF" />
    <corners android:radius="16dp" />
    <stroke
        android:width="1dp"
        android:color="#E2E8F0" />
</shape>
`;

const OVERLAY_BADGE_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#E8F1FA" />
    <corners android:radius="999dp" />
</shape>
`;

const CALLER_ID_NOTIFICATION_ICON_XML = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M20.01,15.38c-1.23,0 -2.42,-0.2 -3.53,-0.56c-0.35,-0.12 -0.74,-0.03 -1.01,0.24l-1.57,1.97c-2.83,-1.35 -5.48,-3.9 -6.89,-6.83l1.95,-1.66c0.27,-0.28 0.35,-0.67 0.24,-1.02c-0.37,-1.11 -0.56,-2.3 -0.56,-3.53c0,-0.54 -0.45,-0.99 -0.99,-0.99H4.19C3.65,3 3,3.24 3,3.99C3,13.28 10.73,21 20.01,21c0.71,0 0.99,-0.63 0.99,-1.18v-3.45c0,-0.54 -0.45,-0.99 -0.99,-0.99z" />
</vector>
`;

function buildCallerIdOverlayManagerKt(packageName: string): string {
  return `package ${packageName}.callerid

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.database.sqlite.SQLiteDatabase
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.CallLog
import android.provider.Settings
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.modules.core.DeviceEventManagerModule
import ${packageName}.MainActivity
import ${packageName}.R
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import kotlin.math.abs

data class MatchedVendor(
    val id: String,
    val name: String,
    val company: String,
    val location: String,
    val memoryTag: String,
    val lastNoteSnippet: String,
    val lastCallSummary: String,
    val phoneDisplay: String,
    val phoneInt64: String,
    val last10Digits: String
)

private data class CompletedCallSnapshot(
    val vendor: MatchedVendor,
    val direction: String,
    val startedAtMs: Long,
    val offhookAtMs: Long,
    val wasAnswered: Boolean
)

object CallerIdOverlayManager {

    private const val CALLER_NOTIFICATION_CHANNEL_ID = "plamani_caller_id_alerts"
    private const val CALLER_NOTIFICATION_ID = 41001

    private val mainHandler = Handler(Looper.getMainLooper())
    val ioExecutor: ExecutorService = Executors.newSingleThreadExecutor()

    private val stateLock = Any()
    private val prefsLock = Any()

    @Volatile
    private var reactAppContext: ReactApplicationContext? = null

    @Volatile
    private var appContextRef: Context? = null

    private var windowManager: WindowManager? = null
    private var overlayView: View? = null
    private var overlayParams: WindowManager.LayoutParams? = null

    private var activeVendor: MatchedVendor? = null
    private var activeCallDirection: String = "incoming"
    private var activeCallStartedAtMs: Long = 0L
    private var activeOffhookAtMs: Long = 0L
    private var activeWasAnswered: Boolean = false
    private var activeOsCallKey: String = ""

    private var pendingOutgoingNumber: String = ""
    private var pendingOutgoingAtMs: Long = 0L
    private var pendingIdleReconcileTask: Runnable? = null

    fun attachReactContext(context: ReactApplicationContext) {
        reactAppContext = context
        appContextRef = context.applicationContext
    }

    private fun emitCompletedCallsChanged() {
        val ctx = reactAppContext ?: return
        try {
            if (ctx.hasActiveReactInstance()) {
                ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit("CallerIdCompletedCallsChanged", null)
            }
        } catch (_: Exception) {
        }
    }

    fun notePendingOutgoingDial(rawNumber: String) {
        val cleaned = rawNumber.trim()
        if (cleaned.isNotEmpty()) {
            synchronized(stateLock) {
                pendingOutgoingNumber = cleaned
                pendingOutgoingAtMs = System.currentTimeMillis()
            }
        }
    }

    fun peekRecentOutgoingNumber(): String? {
        synchronized(stateLock) {
            if (pendingOutgoingNumber.isEmpty()) {
                return null
            }
            val age = System.currentTimeMillis() - pendingOutgoingAtMs
            return if (age in 0L..35_000L) pendingOutgoingNumber else null
        }
    }

    fun hasActiveVendor(): Boolean {
        synchronized(stateLock) {
            return activeVendor != null
        }
    }

    fun normalizePhoneToInt64(rawPhone: String): String {
        val digitsOnly = rawPhone.replace(Regex("\\\\D"), "")
        return when {
            digitsOnly.length == 10 -> "91${'$'}digitsOnly"
            digitsOnly.length == 11 && digitsOnly.startsWith("0") ->
                "91${'$'}{digitsOnly.substring(1)}"
            else -> digitsOnly
        }
    }

    fun extractLast10Digits(rawPhone: String): String {
        val digitsOnly = rawPhone.replace(Regex("\\\\D"), "")
        return if (digitsOnly.length >= 10) digitsOnly.takeLast(10) else digitsOnly
    }

    private fun optCleanString(obj: JSONObject, key: String): String {
        if (obj.isNull(key)) {
            return ""
        }
        val raw = obj.optString(key, "").trim()
        return if (raw.equals("null", ignoreCase = true)) "" else raw
    }

    fun findMatchedVendor(context: Context, rawNumber: String): MatchedVendor? {
        val appContext = context.applicationContext
        val last10 = extractLast10Digits(rawNumber)
        val normalizedInt64 = normalizePhoneToInt64(rawNumber)
        if (last10.isEmpty() && normalizedInt64.isEmpty()) {
            return null
        }

        // 1. Primary lookup: fast SharedPreferences vendor directory synced by JS
        val prefNames = listOf(CallerIdModule.PREFS_VENDOR_DIR, CallerIdModule.PREFS_NAME)
        for (prefName in prefNames) {
            try {
                val prefs = appContext.getSharedPreferences(prefName, Context.MODE_PRIVATE)
                val jsonStr = prefs.getString(CallerIdModule.KEY_DIRECTORY, null) ?: continue
                val jsonArray = JSONArray(jsonStr)
                for (i in 0 until jsonArray.length()) {
                    val obj = jsonArray.optJSONObject(i) ?: continue
                    if (optCleanString(obj, "deletedAt").isNotEmpty()) continue
                    val entryInt64 = obj.optString("phoneInt64", "")
                    val entryLast10 = obj.optString("last10Digits", "").ifEmpty {
                        extractLast10Digits(entryInt64)
                    }
                    val matchedByLast10 = last10.length == 10 && entryLast10 == last10
                    val matchedByExact = normalizedInt64.isNotEmpty() && entryInt64 == normalizedInt64
                    if (matchedByLast10 || matchedByExact) {
                        val explicitName = optCleanString(obj, "name")
                        val label = optCleanString(obj, "label")
                        val fallbackName = when {
                            explicitName.isNotBlank() -> explicitName
                            label.contains(" • ") -> label.split(" • ")[0]
                            label.contains(" (") -> label.split(" (")[0]
                            else -> label
                        }
                        val phoneDisplay = optCleanString(obj, "phoneDisplay").ifBlank { rawNumber }
                        return MatchedVendor(
                            id = optCleanString(obj, "id"),
                            name = fallbackName.ifBlank { "Contact" },
                            company = optCleanString(obj, "company"),
                            location = optCleanString(obj, "location"),
                            memoryTag = optCleanString(obj, "memoryTag"),
                            lastNoteSnippet = optCleanString(obj, "lastNoteSnippet"),
                            lastCallSummary = optCleanString(obj, "lastCallSummary"),
                            phoneDisplay = phoneDisplay,
                            phoneInt64 = entryInt64.ifEmpty { normalizedInt64 },
                            last10Digits = entryLast10.ifEmpty { last10 }
                        )
                    }
                }
            } catch (_: Exception) {
            }
        }

        // 2. Fallback lookup: read-only SQLite query in <10ms
        val dbFile = File(appContext.filesDir, "SQLite/plamani.db")
        if (dbFile.exists()) {
            var db: SQLiteDatabase? = null
            try {
                db = SQLiteDatabase.openDatabase(
                    dbFile.absolutePath,
                    null,
                    SQLiteDatabase.OPEN_READONLY or SQLiteDatabase.NO_LOCALIZED_COLLATORS
                )
                val cursor = db.rawQuery(
                    """
                    SELECT c.id, c.name, c.company_name, c.location, c.memory_tag, c.last_note_snippet, c.phone_raw, c.phone_int64,
                           c.owner_name, c.owner_company_name
                    FROM my_contacts c
                    WHERE c.deleted_at IS NULL
                      AND (
                        CAST(c.phone_int64 AS TEXT) = ?
                        OR (LENGTH(?) = 10 AND substr(CAST(c.phone_int64 AS TEXT), -10) = ?)
                      )
                    LIMIT 1
                    """.trimIndent(),
                    arrayOf(normalizedInt64, last10, last10)
                )
                cursor.use { c ->
                    if (c.moveToFirst()) {
                        val int64Val = c.getString(7) ?: normalizedInt64
                        val ownerName = c.getString(8)?.trim() ?: ""
                        val ownerCompany = c.getString(9)?.trim() ?: ""
                        val vendorName = c.getString(1)?.trim().orEmpty().ifEmpty { ownerName }.ifEmpty { "Contact" }
                        val vendorCompany = c.getString(2)?.trim().orEmpty().ifEmpty { ownerCompany }
                        return MatchedVendor(
                            id = c.getString(0) ?: "",
                            name = vendorName,
                            company = vendorCompany,
                            location = c.getString(3) ?: "",
                            memoryTag = c.getString(4) ?: "",
                            lastNoteSnippet = c.getString(5) ?: "",
                            lastCallSummary = "",
                            phoneDisplay = c.getString(6) ?: rawNumber,
                            phoneInt64 = int64Val,
                            last10Digits = extractLast10Digits(int64Val)
                        )
                    }
                }
            } catch (_: Exception) {
            } finally {
                try {
                    db?.close()
                } catch (_: Exception) {
                }
            }
        }

        return null
    }

    private fun parseServicesJsonAsString(raw: String?): String {
        if (raw.isNullOrBlank()) {
            return ""
        }
        return try {
            val arr = JSONArray(raw)
            val list = mutableListOf<String>()
            for (i in 0 until arr.length()) {
                val item = arr.optString(i, "").trim()
                if (item.isNotEmpty()) {
                    list.add(item)
                }
            }
            list.joinToString(", ")
        } catch (_: Exception) {
            ""
        }
    }

    fun handleNumberDetected(
        context: Context,
        rawNumber: String,
        direction: String,
        alreadyOffhook: Boolean = false
    ) {
        val appContext = context.applicationContext
        ioExecutor.execute {
            val matched = findMatchedVendor(appContext, rawNumber) ?: return@execute
            onCallStarted(
                appContext,
                matched,
                direction = direction,
                alreadyOffhook = alreadyOffhook
            )
        }
    }

    fun onCallStarted(
        context: Context,
        vendor: MatchedVendor,
        direction: String,
        alreadyOffhook: Boolean = false
    ) {
        val appContext = context.applicationContext
        var previousSnapshot: CompletedCallSnapshot? = null
        var displayDirection = direction

        synchronized(stateLock) {
            val nowMs = System.currentTimeMillis()
            val sameCallInFlight =
                activeVendor?.id == vendor.id &&
                    (nowMs - activeCallStartedAtMs) < 30_000L

            if (sameCallInFlight) {
                if (alreadyOffhook && !activeWasAnswered) {
                    activeWasAnswered = true
                    activeOffhookAtMs = nowMs
                }
                displayDirection = activeCallDirection
            } else {
                activeVendor?.let { prevVendor ->
                    if (activeOsCallKey.isNotEmpty()) {
                        previousSnapshot = CompletedCallSnapshot(
                            vendor = prevVendor,
                            direction = activeCallDirection,
                            startedAtMs = activeCallStartedAtMs,
                            offhookAtMs = activeOffhookAtMs,
                            wasAnswered = activeWasAnswered
                        )
                    }
                }

                activeVendor = vendor
                activeCallDirection = direction
                activeCallStartedAtMs = nowMs
                activeWasAnswered = alreadyOffhook
                activeOffhookAtMs = if (alreadyOffhook) nowMs else 0L
                activeOsCallKey = "sm_${'$'}{vendor.id}_${'$'}{nowMs}"
                pendingOutgoingNumber = ""
            }
        }

        previousSnapshot?.let { snapshot ->
            schedulePostCallReconciliation(appContext, snapshot)
        }

        mainHandler.post {
            showOverlayInternal(appContext, vendor, displayDirection)
        }
    }

    fun onCallOffhook(context: Context) {
        val appContext = context.applicationContext
        var vendorToEnsure: MatchedVendor? = null
        var directionToEnsure = "incoming"

        synchronized(stateLock) {
            val current = activeVendor
            if (current != null && !activeWasAnswered) {
                activeWasAnswered = true
                activeOffhookAtMs = System.currentTimeMillis()
            }
            if (current != null) {
                vendorToEnsure = current
                directionToEnsure = activeCallDirection
            }
        }

        vendorToEnsure?.let { vendor ->
            mainHandler.post {
                if (overlayView == null) {
                    showOverlayInternal(appContext, vendor, directionToEnsure)
                }
            }
        }
    }

    fun onCallIdle(context: Context) {
        val appContext = context.applicationContext
        appContextRef = appContext
        val snapshot = synchronized(stateLock) {
            val current = activeVendor
            val snap = if (current != null && activeOsCallKey.isNotEmpty()) {
                CompletedCallSnapshot(
                    vendor = current,
                    direction = activeCallDirection,
                    startedAtMs = activeCallStartedAtMs,
                    offhookAtMs = activeOffhookAtMs,
                    wasAnswered = activeWasAnswered
                )
            } else {
                null
            }
            activeVendor = null
            activeOsCallKey = ""
            activeWasAnswered = false
            activeOffhookAtMs = 0L
            pendingOutgoingNumber = ""
            snap
        }

        mainHandler.post {
            dismissOverlayInternal(appContext)
        }

        if (snapshot != null) {
            schedulePostCallReconciliation(appContext, snapshot)
        } else if (hasReadCallLogPermission(appContext)) {
            ioExecutor.execute {
                val added = reconcileRecentCallLogsNow(appContext)
                if (added > 0) {
                    emitCompletedCallsChanged()
                }
            }
        }
    }

    fun dismissOverlay(context: Context? = null) {
        val targetContext = context?.applicationContext ?: appContextRef
        mainHandler.post {
            dismissOverlayInternal(targetContext)
        }
    }

    private fun dismissOverlayInternal(context: Context? = appContextRef) {
        val current = overlayView
        if (current != null) {
            try {
                windowManager?.removeViewImmediate(current)
            } catch (_: Exception) {
            }
            overlayView = null
            overlayParams = null
        }
        if (context != null) {
            dismissFallbackNotification(context)
        }
    }

    private fun ensureFallbackNotificationChannel(nm: NotificationManager) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val existing = nm.getNotificationChannel(CALLER_NOTIFICATION_CHANNEL_ID)
            if (existing == null) {
                val channel = NotificationChannel(
                    CALLER_NOTIFICATION_CHANNEL_ID,
                    "Caller ID Alerts",
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "Displays contact identity during incoming and outgoing calls."
                    lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                    enableVibration(false)
                    setSound(null, null)
                }
                nm.createNotificationChannel(channel)
            }
        }
    }

    private fun showHeadsUpFallbackNotification(
        context: Context,
        vendor: MatchedVendor,
        direction: String
    ) {
        val appContext = context.applicationContext
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(
                appContext,
                Manifest.permission.POST_NOTIFICATIONS
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            return
        }

        val nm =
            appContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                ?: return
        ensureFallbackNotificationChannel(nm)

        val deepLinkIntent = if (vendor.id.isNotBlank()) {
            Intent(
                Intent.ACTION_VIEW,
                Uri.parse("plamani://vendor/${'$'}{vendor.id}"),
                appContext,
                MainActivity::class.java
            )
        } else {
            Intent(appContext, MainActivity::class.java)
        }.apply {
            setPackage(appContext.packageName)
            flags =
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP
        }

        val contentPendingIntent = PendingIntent.getActivity(
            appContext,
            CALLER_NOTIFICATION_ID,
            deepLinkIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val callTypeLabel = if (direction == "outgoing") "Outgoing Call" else "Incoming Call"
        val subtitleParts = listOf(vendor.company, vendor.location, vendor.memoryTag)
            .map { it.trim() }
            .filter { it.isNotEmpty() && !it.equals(vendor.name, ignoreCase = true) }
            .distinct()
        val phoneText = vendor.phoneDisplay.ifBlank { vendor.phoneInt64 }
        val cleanNote = vendor.lastNoteSnippet.trim().takeUnless {
            it.equals("null", ignoreCase = true)
        } ?: ""

        val summaryLine = if (subtitleParts.isNotEmpty()) {
            subtitleParts.joinToString(" • ")
        } else {
            phoneText
        }

        val bodyLines = mutableListOf<String>()
        if (subtitleParts.isNotEmpty()) {
            bodyLines.add(subtitleParts.joinToString(" • "))
        }
        if (phoneText.isNotBlank()) {
            bodyLines.add(phoneText)
        }
        if (cleanNote.isNotBlank()) {
            bodyLines.add("Note: ${'$'}cleanNote")
        }

        val smallIconRes = appContext.resources
            .getIdentifier("ic_caller_id_notification", "drawable", appContext.packageName)
            .takeIf { it != 0 }
            ?: android.R.drawable.sym_call_incoming

        val notification = NotificationCompat.Builder(appContext, CALLER_NOTIFICATION_CHANNEL_ID)
            .setSmallIcon(smallIconRes)
            .setContentTitle("${'$'}callTypeLabel • ${'$'}{vendor.name}")
            .setContentText(summaryLine)
            .setStyle(NotificationCompat.BigTextStyle().bigText(bodyLines.joinToString("\\n")))
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setDefaults(0)
            .setOngoing(true)
            .setAutoCancel(true)
            .setContentIntent(contentPendingIntent)
            .build()

        try {
            nm.notify(CALLER_NOTIFICATION_ID, notification)
        } catch (_: Exception) {
        }
    }

    private fun dismissFallbackNotification(context: Context) {
        try {
            val nm =
                context.applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            nm?.cancel(CALLER_NOTIFICATION_ID)
        } catch (_: Exception) {
        }
    }

    private fun hasReadCallLogPermission(context: Context): Boolean {
        return ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALL_LOG) ==
            PackageManager.PERMISSION_GRANTED
    }

    private fun formatIsoUtc(timestampMs: Long): String {
        val isoFormat = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply {
            timeZone = TimeZone.getTimeZone("UTC")
        }
        return isoFormat.format(Date(timestampMs))
    }

    private fun appendCompletedCallLocked(
        appContext: Context,
        osCallKey: String,
        vendorId: String,
        phoneInt64: String,
        direction: String,
        durationSeconds: Int,
        calledAtMs: Long,
        fallbackWindowKey: String? = null
    ): Boolean {
        val prefs = appContext.getSharedPreferences(
            CallerIdModule.PREFS_NAME,
            Context.MODE_PRIVATE
        )

        val recordedKeysArr = parseJsonArraySafe(
            prefs.getString(CallerIdModule.KEY_RECORDED_CALL_KEYS, "[]")
        )
        val recordedKeys = linkedSetOf<String>()
        for (i in 0 until recordedKeysArr.length()) {
            val k = recordedKeysArr.optString(i, "")
            if (k.isNotEmpty()) {
                recordedKeys.add(k)
            }
        }
        if (recordedKeys.contains(osCallKey)) {
            return false
        }

        val completedArr = parseJsonArraySafe(
            prefs.getString(CallerIdModule.KEY_COMPLETED_CALLS, "[]")
        )
        for (i in 0 until completedArr.length()) {
            val obj = completedArr.optJSONObject(i) ?: continue
            if (obj.optString("osCallKey", "") == osCallKey) {
                return false
            }
        }

        val entry = JSONObject().apply {
            put("osCallKey", osCallKey)
            put("contactId", vendorId)
            put("phoneInt64", phoneInt64)
            put("direction", direction)
            put("durationSeconds", durationSeconds.coerceAtLeast(0))
            put("calledAt", formatIsoUtc(calledAtMs))
        }
        completedArr.put(entry)

        recordedKeys.add(osCallKey)
        val trimmedKeys = recordedKeys.toList().takeLast(150)
        val newKeysArr = JSONArray().apply {
            trimmedKeys.forEach { put(it) }
        }

        val editor = prefs.edit()
            .putString(CallerIdModule.KEY_COMPLETED_CALLS, completedArr.toString())
            .putString(CallerIdModule.KEY_RECORDED_CALL_KEYS, newKeysArr.toString())

        if (fallbackWindowKey != null) {
            val windowsArr = parseJsonArraySafe(
                prefs.getString(CallerIdModule.KEY_FALLBACK_CALL_WINDOWS, "[]")
            )
            val windows = linkedSetOf<String>()
            for (i in 0 until windowsArr.length()) {
                val w = windowsArr.optString(i, "")
                if (w.isNotEmpty()) {
                    windows.add(w)
                }
            }
            windows.add(fallbackWindowKey)
            val newWinArr = JSONArray().apply {
                windows.toList().takeLast(80).forEach { put(it) }
            }
            editor.putString(CallerIdModule.KEY_FALLBACK_CALL_WINDOWS, newWinArr.toString())
        }

        editor.apply()
        return true
    }

    private fun parseJsonArraySafe(raw: String?): JSONArray {
        if (raw.isNullOrBlank()) {
            return JSONArray()
        }
        return try {
            JSONArray(raw)
        } catch (_: Exception) {
            JSONArray()
        }
    }

    private fun buildFallbackWindowKey(vendorId: String, timestampMs: Long): String {
        val bucket = timestampMs / 15_000L
        return "${'$'}vendorId:${'$'}bucket"
    }

    private fun hasMatchingFallbackWindow(
        windows: Set<String>,
        vendorId: String,
        timestampMs: Long
    ): Boolean {
        val bucket = timestampMs / 15_000L
        return windows.contains("${'$'}vendorId:${'$'}{bucket - 1}") ||
            windows.contains("${'$'}vendorId:${'$'}bucket") ||
            windows.contains("${'$'}vendorId:${'$'}{bucket + 1}")
    }

    fun initializeCallLogWatermarkIfNeeded(context: Context) {
        val appContext = context.applicationContext
        synchronized(prefsLock) {
            val prefs = appContext.getSharedPreferences(
                CallerIdModule.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val current = prefs.getLong(CallerIdModule.KEY_LAST_SYNCED_CALL_DATE_MS, 0L)
            if (current <= 0L) {
                prefs.edit()
                    .putLong(CallerIdModule.KEY_LAST_SYNCED_CALL_DATE_MS, System.currentTimeMillis())
                    .apply()
            }
        }
    }

    fun consumeCompletedCallsJson(context: Context): String {
        val appContext = context.applicationContext
        synchronized(prefsLock) {
            if (hasReadCallLogPermission(appContext)) {
                reconcileRecentCallLogsLocked(appContext)
            }
            val prefs = appContext.getSharedPreferences(
                CallerIdModule.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val raw = prefs.getString(CallerIdModule.KEY_COMPLETED_CALLS, "[]") ?: "[]"
            if (raw != "[]") {
                prefs.edit().putString(CallerIdModule.KEY_COMPLETED_CALLS, "[]").apply()
            }
            return raw
        }
    }

    fun reconcileRecentCallLogsNow(context: Context): Int {
        val appContext = context.applicationContext
        if (!hasReadCallLogPermission(appContext)) {
            return 0
        }

        synchronized(prefsLock) {
            return reconcileRecentCallLogsLocked(appContext)
        }
    }

    private fun reconcileRecentCallLogsLocked(appContext: Context): Int {
        val prefs = appContext.getSharedPreferences(
            CallerIdModule.PREFS_NAME,
            Context.MODE_PRIVATE
        )
        val lastSyncedMs = prefs.getLong(CallerIdModule.KEY_LAST_SYNCED_CALL_DATE_MS, 0L)
        if (lastSyncedMs <= 0L) {
            prefs.edit()
                .putLong(CallerIdModule.KEY_LAST_SYNCED_CALL_DATE_MS, System.currentTimeMillis())
                .apply()
            return 0
        }

        val querySinceMs = (lastSyncedMs - 15_000L).coerceAtLeast(0L)
        val windowsArr = parseJsonArraySafe(
            prefs.getString(CallerIdModule.KEY_FALLBACK_CALL_WINDOWS, "[]")
        )
        val fallbackWindows = hashSetOf<String>()
        for (i in 0 until windowsArr.length()) {
            val w = windowsArr.optString(i, "")
            if (w.isNotEmpty()) {
                fallbackWindows.add(w)
            }
        }

        var addedCount = 0
        var latestSeenDateMs = lastSyncedMs

        try {
            val cursor = appContext.contentResolver.query(
                CallLog.Calls.CONTENT_URI,
                arrayOf(
                    CallLog.Calls._ID,
                    CallLog.Calls.NUMBER,
                    CallLog.Calls.TYPE,
                    CallLog.Calls.DURATION,
                    CallLog.Calls.DATE
                ),
                "${'$'}{CallLog.Calls.DATE} >= ?",
                arrayOf(querySinceMs.toString()),
                "${'$'}{CallLog.Calls.DATE} ASC"
            )

            cursor?.use { c ->
                while (c.moveToNext()) {
                    val rowId = c.getLong(0)
                    val number = c.getString(1) ?: ""
                    val callType = c.getInt(2)
                    val durationSec = c.getInt(3).coerceAtLeast(0)
                    val dateMs = c.getLong(4)

                    if (dateMs > latestSeenDateMs) {
                        latestSeenDateMs = dateMs
                    }

                    if (number.isBlank()) {
                        continue
                    }

                    val direction = when (callType) {
                        CallLog.Calls.INCOMING_TYPE -> "incoming"
                        CallLog.Calls.OUTGOING_TYPE -> "outgoing"
                        CallLog.Calls.MISSED_TYPE,
                        CallLog.Calls.REJECTED_TYPE,
                        CallLog.Calls.BLOCKED_TYPE -> "missed"
                        else -> continue
                    }

                    val vendor = findMatchedVendor(appContext, number) ?: continue
                    if (vendor.id.isBlank()) {
                        continue
                    }

                    if (hasMatchingFallbackWindow(fallbackWindows, vendor.id, dateMs)) {
                        continue
                    }

                    val osKey = "os_cl_${'$'}{rowId}_${'$'}{dateMs}"
                    val inserted = appendCompletedCallLocked(
                        appContext = appContext,
                        osCallKey = osKey,
                        vendorId = vendor.id,
                        phoneInt64 = vendor.phoneInt64,
                        direction = direction,
                        durationSeconds = if (direction == "missed") 0 else durationSec,
                        calledAtMs = dateMs
                    )
                    if (inserted) {
                        addedCount += 1
                    }
                }
            }
        } catch (_: Exception) {
        }

        if (latestSeenDateMs > lastSyncedMs) {
            prefs.edit()
                .putLong(CallerIdModule.KEY_LAST_SYNCED_CALL_DATE_MS, latestSeenDateMs)
                .apply()
        }

        return addedCount
    }

    private fun hasRecordedVendorCallNear(
        appContext: Context,
        vendorId: String,
        startedAtMs: Long
    ): Boolean {
        synchronized(prefsLock) {
            val prefs = appContext.getSharedPreferences(
                CallerIdModule.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val arr = parseJsonArraySafe(
                prefs.getString(CallerIdModule.KEY_COMPLETED_CALLS, "[]")
            )
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val entryContactId = obj.optString("contactId", "").ifEmpty {
                    obj.optString("vendorId", "")
                }
                if (entryContactId == vendorId) {
                    val key = obj.optString("osCallKey", "")
                    if (key.startsWith("os_cl_")) {
                        val parts = key.split("_")
                        val dateMs = parts.lastOrNull()?.toLongOrNull() ?: 0L
                        if (abs(dateMs - startedAtMs) <= 25_000L) {
                            return true
                        }
                    }
                }
            }
        }
        return false
    }

    private fun schedulePostCallReconciliation(
        appContext: Context,
        snapshot: CompletedCallSnapshot
    ) {
        pendingIdleReconcileTask?.let { mainHandler.removeCallbacks(it) }

        if (!hasReadCallLogPermission(appContext)) {
            ioExecutor.execute {
                persistFallbackSnapshot(appContext, snapshot)
                emitCompletedCallsChanged()
            }
            return
        }

        val firstCheck = Runnable {
            ioExecutor.execute {
                val added = reconcileRecentCallLogsNow(appContext)
                if (hasRecordedVendorCallNear(appContext, snapshot.vendor.id, snapshot.startedAtMs)) {
                    emitCompletedCallsChanged()
                    return@execute
                }

                // OEMs such as Vivo / Xiaomi / Oppo can delay writing CallLog.Calls by 1-2.5s.
                mainHandler.postDelayed({
                    ioExecutor.execute {
                        reconcileRecentCallLogsNow(appContext)
                        if (!hasRecordedVendorCallNear(appContext, snapshot.vendor.id, snapshot.startedAtMs)) {
                            persistFallbackSnapshot(appContext, snapshot)
                        }
                        emitCompletedCallsChanged()
                    }
                }, 1_600L)

                if (added > 0) {
                    emitCompletedCallsChanged()
                }
            }
        }

        pendingIdleReconcileTask = firstCheck
        mainHandler.postDelayed(firstCheck, 900L)
    }

    private fun persistFallbackSnapshot(
        appContext: Context,
        snapshot: CompletedCallSnapshot
    ) {
        val nowMs = System.currentTimeMillis()
        val durationSeconds = if (snapshot.wasAnswered && snapshot.offhookAtMs > 0L) {
            ((nowMs - snapshot.offhookAtMs) / 1000L).toInt().coerceAtLeast(1)
        } else {
            0
        }

        val finalDirection = when {
            snapshot.direction == "outgoing" -> "outgoing"
            snapshot.wasAnswered -> "incoming"
            else -> "missed"
        }

        val osCallKey = "sm_${'$'}{snapshot.vendor.id}_${'$'}{snapshot.startedAtMs}"
        val fallbackWindowKey = buildFallbackWindowKey(snapshot.vendor.id, snapshot.startedAtMs)

        synchronized(prefsLock) {
            appendCompletedCallLocked(
                appContext = appContext,
                osCallKey = osCallKey,
                vendorId = snapshot.vendor.id,
                phoneInt64 = snapshot.vendor.phoneInt64,
                direction = finalDirection,
                durationSeconds = durationSeconds,
                calledAtMs = snapshot.startedAtMs,
                fallbackWindowKey = fallbackWindowKey
            )
        }
    }

    private fun dp(context: Context, value: Int): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            context.resources.displayMetrics
        ).toInt()
    }

    private fun buildInitials(name: String): String {
        val parts = name.trim().split(Regex("\\\\s+")).filter { it.isNotEmpty() }
        return when {
            parts.size >= 2 -> "${'$'}{parts[0].first().uppercaseChar()}${'$'}{parts[1].first().uppercaseChar()}"
            parts.size == 1 -> parts[0].take(2).uppercase(Locale.US)
            else -> "CT"
        }
    }

    @Suppress("DEPRECATION")
    private fun showOverlayInternal(context: Context, vendor: MatchedVendor, direction: String) {
        val appContext = context.applicationContext
        appContextRef = appContext
        dismissOverlayInternal(appContext)

        if (!Settings.canDrawOverlays(appContext)) {
            showHeadsUpFallbackNotification(appContext, vendor, direction)
            return
        }

        val wm = appContext.getSystemService(Context.WINDOW_SERVICE) as? WindowManager
        if (wm == null) {
            showHeadsUpFallbackNotification(appContext, vendor, direction)
            return
        }
        windowManager = wm

        val outerWrapper = FrameLayout(context).apply {
            setPadding(dp(context, 16), dp(context, 8), dp(context, 16), dp(context, 8))
        }

        val cardBg = GradientDrawable().apply {
            setColor(Color.parseColor("#0F172A"))
            cornerRadius = dp(context, 18).toFloat()
            setStroke(dp(context, 1), Color.parseColor("#1E293B"))
        }

        val card = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg
            elevation = dp(context, 16).toFloat()
            clipToOutline = true
        }

        // 1. Top Brand Header Bar (#011646 deep Plamani navy)
        val headerBg = GradientDrawable().apply {
            setColor(Color.parseColor("#011646"))
            val r = dp(context, 18).toFloat()
            cornerRadii = floatArrayOf(r, r, r, r, 0f, 0f, 0f, 0f)
        }

        val headerRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = headerBg
            setPadding(dp(context, 14), dp(context, 10), dp(context, 14), dp(context, 10))
        }

        val logoResId =
            context.resources
                .getIdentifier("plamani_caller_logo", "drawable", context.packageName)
                .takeIf { it != 0 }
                ?: context.resources
                    .getIdentifier("splashscreen_logo", "drawable", context.packageName)
                    .takeIf { it != 0 }
                ?: R.drawable.splashscreen_logo

        val logoView: View = if (logoResId != 0) {
            try {
                ImageView(context).apply {
                    scaleType = ImageView.ScaleType.FIT_CENTER
                    setImageResource(logoResId)
                }
            } catch (_: Exception) {
                val piBadgeBg = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(Color.parseColor("#0A66C2"))
                    setStroke(dp(context, 2), Color.WHITE)
                }
                TextView(context).apply {
                    text = "Pi"
                    setTextColor(Color.WHITE)
                    setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                    setTypeface(Typeface.SERIF, Typeface.BOLD_ITALIC)
                    gravity = Gravity.CENTER
                    background = piBadgeBg
                }
            }
        } else {
            val piBadgeBg = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor("#0A66C2"))
                setStroke(dp(context, 2), Color.WHITE)
            }
            TextView(context).apply {
                text = "Pi"
                setTextColor(Color.WHITE)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                setTypeface(Typeface.SERIF, Typeface.BOLD_ITALIC)
                gravity = Gravity.CENTER
                background = piBadgeBg
            }
        }
        headerRow.addView(logoView, LinearLayout.LayoutParams(dp(context, 28), dp(context, 28)))

        val brandTitle = TextView(context).apply {
            text = "Plamani"
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTypeface(Typeface.DEFAULT_BOLD)
        }
        headerRow.addView(
            brandTitle,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                marginStart = dp(context, 8)
            }
        )

        val statusPillBg = GradientDrawable().apply {
            setColor(Color.parseColor("#1E3A8A"))
            cornerRadius = dp(context, 999).toFloat()
        }
        val statusPill = TextView(context).apply {
            text = if (direction == "outgoing") "OUTGOING CALL" else "INCOMING CALL"
            setTextColor(Color.parseColor("#93C5FD"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
            setTypeface(Typeface.DEFAULT_BOLD)
            background = statusPillBg
            setPadding(dp(context, 8), dp(context, 3), dp(context, 8), dp(context, 3))
        }
        headerRow.addView(
            statusPill,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                marginStart = dp(context, 8)
            }
        )

        val headerSpacer = View(context)
        headerRow.addView(headerSpacer, LinearLayout.LayoutParams(0, 1, 1f))

        val closeBg = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(Color.parseColor("#1E293B"))
        }
        val closeButton = TextView(context).apply {
            text = "✕"
            setTextColor(Color.parseColor("#CBD5E1"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTypeface(Typeface.DEFAULT_BOLD)
            gravity = Gravity.CENTER
            background = closeBg
            setOnClickListener {
                dismissOverlayInternal(appContext)
            }
        }
        headerRow.addView(closeButton, LinearLayout.LayoutParams(dp(context, 30), dp(context, 30)))
        card.addView(headerRow)

        // 2. Main Vendor Identity Body
        val bodyContainer = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(context, 16), dp(context, 14), dp(context, 16), dp(context, 16))
            if (vendor.id.isNotBlank()) {
                setOnClickListener {
                    dismissOverlayInternal(appContext)
                    val launchIntent = Intent(appContext, MainActivity::class.java).apply {
                        action = Intent.ACTION_VIEW
                        setPackage(appContext.packageName)
                        flags =
                            Intent.FLAG_ACTIVITY_NEW_TASK or
                                Intent.FLAG_ACTIVITY_SINGLE_TOP or
                                Intent.FLAG_ACTIVITY_CLEAR_TOP
                        data = Uri.parse("plamani://vendor/${'$'}{vendor.id}")
                    }
                    appContext.startActivity(launchIntent)
                }
            }
        }

        val identityRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val avatarBg = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(Color.parseColor("#0A66C2"))
        }
        val avatarView = TextView(context).apply {
            text = buildInitials(vendor.name)
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
            setTypeface(Typeface.DEFAULT_BOLD)
            gravity = Gravity.CENTER
            background = avatarBg
        }
        identityRow.addView(avatarView, LinearLayout.LayoutParams(dp(context, 48), dp(context, 48)))

        val infoColumn = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
        }

        val nameView = TextView(context).apply {
            text = vendor.name
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
            setTypeface(Typeface.DEFAULT_BOLD)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        }
        infoColumn.addView(nameView)

        val subtitleParts = listOf(vendor.company, vendor.location, vendor.memoryTag)
            .map { it.trim() }
            .filter { it.isNotEmpty() && !it.equals(vendor.name, ignoreCase = true) }
            .distinct()
        if (subtitleParts.isNotEmpty()) {
            val subtitleView = TextView(context).apply {
                text = subtitleParts.joinToString(" • ")
                setTextColor(Color.parseColor("#38BDF8"))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
                maxLines = 1
                ellipsize = TextUtils.TruncateAt.END
            }
            infoColumn.addView(
                subtitleView,
                LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    topMargin = dp(context, 2)
                }
            )
        }

        val phoneMetaRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val phoneView = TextView(context).apply {
            text = vendor.phoneDisplay.ifBlank { vendor.phoneInt64 }
            setTextColor(Color.parseColor("#CBD5E1"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        }
        phoneMetaRow.addView(phoneView)

        infoColumn.addView(
            phoneMetaRow,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                topMargin = dp(context, 4)
            }
        )

        identityRow.addView(
            infoColumn,
            LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginStart = dp(context, 14)
            }
        )
        bodyContainer.addView(identityRow)

        val cleanNote = vendor.lastNoteSnippet.trim().takeUnless {
            it.equals("null", ignoreCase = true)
        } ?: ""
        val cleanCallSummary = vendor.lastCallSummary.trim().takeUnless {
            it.equals("null", ignoreCase = true)
        } ?: ""
        val contextStripText = when {
            cleanNote.isNotBlank() -> "📝 ${'$'}cleanNote"
            cleanCallSummary.isNotBlank() -> "📞 Last call: ${'$'}cleanCallSummary"
            else -> ""
        }
        if (contextStripText.isNotEmpty()) {
            val stripBg = GradientDrawable().apply {
                setColor(Color.parseColor("#1E293B"))
                cornerRadius = dp(context, 10).toFloat()
            }
            val stripView = TextView(context).apply {
                text = contextStripText
                setTextColor(Color.parseColor("#E2E8F0"))
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
                background = stripBg
                maxLines = 2
                ellipsize = TextUtils.TruncateAt.END
                setPadding(dp(context, 12), dp(context, 8), dp(context, 12), dp(context, 8))
            }
            bodyContainer.addView(
                stripView,
                LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    topMargin = dp(context, 12)
                }
            )
        }

        card.addView(bodyContainer)
        outerWrapper.addView(
            card,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.WRAP_CONTENT
            )
        )

        val layoutType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            layoutType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.CENTER_VERTICAL or Gravity.CENTER_HORIZONTAL
            x = 0
            y = 0
        }

        // Allow vertical dragging from header bar
        val dragSlop = dp(context, 8)
        var initialY = 0
        var initialTouchY = 0f
        var dragging = false
        headerRow.setOnTouchListener { _, event ->
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    initialY = params.y
                    initialTouchY = event.rawY
                    dragging = false
                    false
                }
                MotionEvent.ACTION_MOVE -> {
                    val deltaY = event.rawY - initialTouchY
                    if (!dragging && abs(deltaY) > dragSlop) {
                        dragging = true
                    }
                    if (dragging) {
                        params.y = initialY + deltaY.toInt()
                        try {
                            wm.updateViewLayout(outerWrapper, params)
                        } catch (_: Exception) {
                        }
                        true
                    } else {
                        false
                    }
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> dragging
                else -> false
            }
        }

        try {
            wm.addView(outerWrapper, params)
            overlayView = outerWrapper
            overlayParams = params
            mainHandler.postDelayed({
                if (overlayView === outerWrapper &&
                    (!outerWrapper.isAttachedToWindow ||
                        outerWrapper.windowVisibility != View.VISIBLE ||
                        outerWrapper.width == 0 ||
                        outerWrapper.height == 0)
                ) {
                    dismissOverlayInternal(appContext)
                    showHeadsUpFallbackNotification(appContext, vendor, direction)
                }
            }, 250L)
        } catch (_: Exception) {
            overlayView = null
            overlayParams = null
            showHeadsUpFallbackNotification(appContext, vendor, direction)
        }
    }
}
`;
}

function buildCallStateReceiverKt(packageName: string): string {
  return `package ${packageName}.callerid

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import android.provider.CallLog
import android.telephony.TelephonyManager
import androidx.core.content.ContextCompat

class CallStateReceiver : BroadcastReceiver() {

    companion object {
        private val mainHandler = Handler(Looper.getMainLooper())
    }

    @Suppress("DEPRECATION")
    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        val appContext = context.applicationContext

        if (action == TelephonyManager.ACTION_PHONE_STATE_CHANGED) {
            val state = intent.getStringExtra(TelephonyManager.EXTRA_STATE) ?: return
            val extraNumber = intent.getStringExtra(TelephonyManager.EXTRA_INCOMING_NUMBER)

            when (state) {
                TelephonyManager.EXTRA_STATE_RINGING -> {
                    val candidate = extraNumber?.takeIf { it.isNotBlank() } ?: return
                    val pendingResult = goAsync()
                    CallerIdOverlayManager.ioExecutor.execute {
                        try {
                            val vendor = CallerIdOverlayManager.findMatchedVendor(appContext, candidate)
                            if (vendor != null) {
                                CallerIdOverlayManager.onCallStarted(
                                    appContext,
                                    vendor,
                                    direction = "incoming",
                                    alreadyOffhook = false
                                )
                            }
                        } finally {
                            pendingResult.finish()
                        }
                    }
                }

                TelephonyManager.EXTRA_STATE_OFFHOOK -> {
                    val pendingResult = goAsync()
                    CallerIdOverlayManager.ioExecutor.execute {
                        try {
                            if (CallerIdOverlayManager.hasActiveVendor()) {
                                CallerIdOverlayManager.onCallOffhook(appContext)
                                return@execute
                            }

                            val candidate = resolveOutgoingCandidate(appContext, extraNumber)
                            if (!candidate.isNullOrBlank()) {
                                val vendor = CallerIdOverlayManager.findMatchedVendor(appContext, candidate)
                                if (vendor != null) {
                                    CallerIdOverlayManager.onCallStarted(
                                        appContext,
                                        vendor,
                                        direction = "outgoing",
                                        alreadyOffhook = true
                                    )
                                    return@execute
                                }
                            }

                            // Retry once briefly on Android 9 / Vivo if outgoing dial log writes slowly.
                            mainHandler.postDelayed({
                                CallerIdOverlayManager.ioExecutor.execute {
                                    if (CallerIdOverlayManager.hasActiveVendor()) {
                                        CallerIdOverlayManager.onCallOffhook(appContext)
                                        return@execute
                                    }
                                    val tm = appContext.getSystemService(Context.TELEPHONY_SERVICE) as? TelephonyManager
                                    if (tm?.callState != TelephonyManager.CALL_STATE_OFFHOOK) {
                                        return@execute
                                    }
                                    val delayedCandidate = resolveOutgoingCandidate(appContext, extraNumber)
                                    if (!delayedCandidate.isNullOrBlank()) {
                                        val vendor = CallerIdOverlayManager.findMatchedVendor(appContext, delayedCandidate)
                                        if (vendor != null) {
                                            CallerIdOverlayManager.onCallStarted(
                                                appContext,
                                                vendor,
                                                direction = "outgoing",
                                                alreadyOffhook = true
                                            )
                                        }
                                    }
                                }
                            }, 450L)
                        } finally {
                            pendingResult.finish()
                        }
                    }
                }

                TelephonyManager.EXTRA_STATE_IDLE -> {
                    CallerIdOverlayManager.onCallIdle(appContext)
                }
            }
        }
    }

    private fun resolveOutgoingCandidate(context: Context, extraNumber: String?): String? {
        return extraNumber?.takeIf { it.isNotBlank() }
            ?: CallerIdOverlayManager.peekRecentOutgoingNumber()
            ?: queryRecentCallLogNumber(context)
    }

    private fun queryRecentCallLogNumber(context: Context): String? {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_CALL_LOG) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            return null
        }

        return try {
            val cursor = context.contentResolver.query(
                CallLog.Calls.CONTENT_URI,
                arrayOf(CallLog.Calls.NUMBER, CallLog.Calls.DATE),
                null,
                null,
                "${'$'}{CallLog.Calls.DATE} DESC"
            )
            cursor?.use { c ->
                if (c.moveToFirst()) {
                    val number = c.getString(0)
                    val dateMs = c.getLong(1)
                    if (System.currentTimeMillis() - dateMs <= 25_000L && !number.isNullOrBlank()) {
                        return number
                    }
                }
            }
            null
        } catch (_: Exception) {
            null
        }
    }
}
`;
}

function buildVendorCallScreeningServiceKt(packageName: string): string {
  return `package ${packageName}.callerid

import android.os.Build
import android.telecom.Call
import android.telecom.CallScreeningService

class VendorCallScreeningService : CallScreeningService() {

    override fun onScreenCall(callDetails: Call.Details) {
        // Always respond immediately so incoming/outgoing calls are never blocked or delayed.
        respondToCall(callDetails, CallResponse.Builder().build())

        val rawHandle = callDetails.handle?.schemeSpecificPart ?: return
        val isOutgoing = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            callDetails.callDirection == Call.Details.DIRECTION_OUTGOING
        } else {
            false
        }

        if (isOutgoing) {
            CallerIdOverlayManager.notePendingOutgoingDial(rawHandle)
        }

        val direction = if (isOutgoing) "outgoing" else "incoming"
        CallerIdOverlayManager.handleNumberDetected(
            applicationContext,
            rawNumber = rawHandle,
            direction = direction,
            alreadyOffhook = false
        )
    }
}
`;
}

function buildCallerIdModuleKt(packageName: string): string {
  return `package ${packageName}.callerid

import android.Manifest
import android.app.Activity
import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.PermissionAwareActivity
import com.facebook.react.modules.core.PermissionListener

class CallerIdModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        const val PREFS_NAME = "plamani_caller_id_prefs"
        const val PREFS_VENDOR_DIR = "vendor_caller_id_prefs"
        const val KEY_DIRECTORY = "caller_directory_snapshot"
        const val KEY_COMPLETED_CALLS = "pending_completed_calls"
        const val KEY_RECORDED_CALL_KEYS = "recorded_call_keys"
        const val KEY_FALLBACK_CALL_WINDOWS = "fallback_call_windows"
        const val KEY_LAST_SYNCED_CALL_DATE_MS = "last_synced_call_date_ms"

        private const val REQ_CALL_SCREENING_ROLE = 4101
        private const val REQ_OVERLAY_PERMISSION = 4102
        private const val REQ_PHONE_PERMISSIONS = 4104
        private const val REQ_RUNTIME_PERMISSIONS = 4105
        private const val REQ_CALENDAR_PERMISSIONS = 4107
    }

    private var rolePromise: Promise? = null
    private var overlayPromise: Promise? = null

    private val activityEventListener = object : BaseActivityEventListener() {
        override fun onActivityResult(
            activity: Activity,
            requestCode: Int,
            resultCode: Int,
            data: Intent?
        ) {
            when (requestCode) {
                REQ_CALL_SCREENING_ROLE -> {
                    val p = rolePromise
                    rolePromise = null
                    p?.resolve(isCallScreeningRoleHeld())
                }
                REQ_OVERLAY_PERMISSION -> {
                    val p = overlayPromise
                    overlayPromise = null
                    p?.resolve(Settings.canDrawOverlays(reactApplicationContext))
                }
            }
        }
    }

    init {
        reactContext.addActivityEventListener(activityEventListener)
        CallerIdOverlayManager.attachReactContext(reactContext)
    }

    override fun getName(): String = "CallerIdModule"

    private fun isCallScreeningRoleSupported(): Boolean {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
    }

    private fun isCallScreeningRoleHeld(): Boolean {
        if (!isCallScreeningRoleSupported()) {
            return false
        }
        val roleManager =
            reactApplicationContext.getSystemService(Context.ROLE_SERVICE) as? RoleManager
                ?: return false
        return roleManager.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)
    }

    private fun hasPermission(permission: String): Boolean {
        return ContextCompat.checkSelfPermission(
            reactApplicationContext,
            permission
        ) == PackageManager.PERMISSION_GRANTED
    }

    private fun getRequiredPhonePermissionNames(): Array<String> {
        return arrayOf(
            Manifest.permission.READ_PHONE_STATE,
            Manifest.permission.READ_CALL_LOG
        )
    }

    private fun hasRequiredPhonePermissions(): Boolean {
        return hasPermission(Manifest.permission.READ_PHONE_STATE) &&
            hasPermission(Manifest.permission.READ_CALL_LOG)
    }

    private fun isIgnoringBatteryOptimizations(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            return true
        }
        val pm = reactApplicationContext.getSystemService(Context.POWER_SERVICE) as? PowerManager
            ?: return true
        return pm.isIgnoringBatteryOptimizations(reactApplicationContext.packageName)
    }

    private fun canAskAgainForPermissions(permissions: Array<String>): Boolean {
        val activity = reactApplicationContext.currentActivity ?: return true
        for (perm in permissions) {
            if (!hasPermission(perm) && ActivityCompat.shouldShowRequestPermissionRationale(activity, perm)) {
                return true
            }
        }
        return permissions.any { !hasPermission(it) }
    }

    private fun requestPermissionsUnified(
        permissions: Array<String>,
        requestCode: Int,
        requiredPermissions: Array<String> = permissions,
        onComplete: (allRequiredGranted: Boolean, canAskAgain: Boolean) -> Unit
    ) {
        val missing = permissions.filter { !hasPermission(it) }.toTypedArray()
        if (missing.isEmpty()) {
            onComplete(true, true)
            return
        }

        val activity = reactApplicationContext.currentActivity
        if (activity is PermissionAwareActivity) {
            activity.requestPermissions(
                missing,
                requestCode,
                PermissionListener { code, requestedPerms, grantResults ->
                    if (code != requestCode) {
                        return@PermissionListener false
                    }
                    val requiredSet = requiredPermissions.toSet()
                    val allRequiredGranted = requiredPermissions.all { hasPermission(it) }
                    var canAskAgain = true
                    if (!allRequiredGranted) {
                        for (i in requestedPerms.indices) {
                            val perm = requestedPerms[i]
                            if (!requiredSet.contains(perm)) {
                                continue
                            }
                            val res = grantResults.getOrNull(i) ?: PackageManager.PERMISSION_DENIED
                            if (res != PackageManager.PERMISSION_GRANTED &&
                                !ActivityCompat.shouldShowRequestPermissionRationale(activity, perm)
                            ) {
                                canAskAgain = false
                                break
                            }
                        }
                    }
                    onComplete(allRequiredGranted, canAskAgain)
                    true
                }
            )
            return
        }

        if (activity != null) {
            ActivityCompat.requestPermissions(activity, missing, requestCode)
        }
        val stillAllGranted = requiredPermissions.all { hasPermission(it) }
        onComplete(stillAllGranted, canAskAgainForPermissions(requiredPermissions))
    }

    @ReactMethod
    fun getStatus(promise: Promise) {
        val result = Arguments.createMap().apply {
            putInt("apiLevel", Build.VERSION.SDK_INT)
            putBoolean("isCallScreeningRoleSupported", isCallScreeningRoleSupported())
            putBoolean("isIgnoringBatteryOptimizations", isIgnoringBatteryOptimizations())
            putBoolean("hasPhonePermissions", hasRequiredPhonePermissions())
            putBoolean("hasCallScreeningRole", isCallScreeningRoleHeld())
            putBoolean("hasOverlayPermission", Settings.canDrawOverlays(reactApplicationContext))
            putBoolean("callDirectoryEnabled", false)
        }
        promise.resolve(result)
    }

    @ReactMethod
    fun requestRuntimePermissions(promise: Promise) {
        val requiredPermissions = getRequiredPhonePermissionNames()
        val allToRequest = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            arrayOf(*requiredPermissions, Manifest.permission.POST_NOTIFICATIONS)
        } else {
            requiredPermissions
        }
        requestPermissionsUnified(
            permissions = allToRequest,
            requestCode = REQ_RUNTIME_PERMISSIONS,
            requiredPermissions = requiredPermissions
        ) { _, canAskAgain ->
            val phoneOk = hasRequiredPhonePermissions()
            val result = Arguments.createMap().apply {
                putBoolean("granted", phoneOk)
                putBoolean("hasPhonePermissions", phoneOk)
                putBoolean("canAskAgain", canAskAgain)
            }
            promise.resolve(result)
        }
    }

    @ReactMethod
    fun requestPhonePermissions(promise: Promise) {
        requestPermissionsUnified(getRequiredPhonePermissionNames(), REQ_PHONE_PERMISSIONS) { _, _ ->
            promise.resolve(hasRequiredPhonePermissions())
        }
    }

    @ReactMethod
    fun requestCallScreeningRole(promise: Promise) {
        if (!isCallScreeningRoleSupported()) {
            promise.resolve(false)
            return
        }
        if (isCallScreeningRoleHeld()) {
            promise.resolve(true)
            return
        }

        val activity = reactApplicationContext.currentActivity
        val roleManager =
            reactApplicationContext.getSystemService(Context.ROLE_SERVICE) as? RoleManager
        if (activity == null || roleManager == null) {
            promise.resolve(false)
            return
        }

        rolePromise = promise
        val intent = roleManager.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING)
        activity.startActivityForResult(intent, REQ_CALL_SCREENING_ROLE)
    }

    @ReactMethod
    fun requestOverlayPermission(promise: Promise) {
        if (Settings.canDrawOverlays(reactApplicationContext)) {
            promise.resolve(true)
            return
        }

        val activity = reactApplicationContext.currentActivity
        if (activity == null) {
            promise.resolve(false)
            return
        }

        overlayPromise = promise
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:${'$'}{reactApplicationContext.packageName}")
        )
        activity.startActivityForResult(intent, REQ_OVERLAY_PERMISSION)
    }

    private fun buildAppDetailsIntent(): Intent {
        return Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.parse("package:${'$'}{reactApplicationContext.packageName}")
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
    }

    @ReactMethod
    fun openAppSettings(promise: Promise) {
        val opened = tryStartFirstAvailable(listOf(buildAppDetailsIntent(), Intent(Settings.ACTION_SETTINGS)))
        promise.resolve(opened)
    }

    private fun tryStartFirstAvailable(intents: List<Intent>): Boolean {
        for (intent in intents) {
            try {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                reactApplicationContext.startActivity(intent)
                return true
            } catch (_: Exception) {
            }
        }
        return false
    }

    @ReactMethod
    fun syncDirectory(entriesJson: String, promise: Promise) {
        reactApplicationContext
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_DIRECTORY, entriesJson)
            .apply()
        reactApplicationContext
            .getSharedPreferences(PREFS_VENDOR_DIR, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_DIRECTORY, entriesJson)
            .apply()
        CallerIdOverlayManager.initializeCallLogWatermarkIfNeeded(reactApplicationContext)
        promise.resolve(true)
    }

    @ReactMethod
    fun clearDirectory(promise: Promise) {
        CallerIdOverlayManager.dismissOverlay(reactApplicationContext)
        reactApplicationContext
            .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_DIRECTORY)
            .remove(KEY_COMPLETED_CALLS)
            .remove(KEY_RECORDED_CALL_KEYS)
            .remove(KEY_FALLBACK_CALL_WINDOWS)
            .remove(KEY_LAST_SYNCED_CALL_DATE_MS)
            .apply()
        reactApplicationContext
            .getSharedPreferences(PREFS_VENDOR_DIR, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_DIRECTORY)
            .apply()
        promise.resolve(true)
    }

    @ReactMethod
    fun consumeCompletedCalls(promise: Promise) {
        CallerIdOverlayManager.ioExecutor.execute {
            val raw = CallerIdOverlayManager.consumeCompletedCallsJson(reactApplicationContext)
            promise.resolve(raw)
        }
    }

    private fun launchDialIntent(action: String, phoneNumber: String): Boolean {
        val trimmed = phoneNumber.trim()
        if (trimmed.isEmpty()) {
            return false
        }
        val intent = Intent(action, Uri.parse("tel:$trimmed")).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return try {
            reactApplicationContext.startActivity(intent)
            true
        } catch (_: Exception) {
            false
        }
    }

    @ReactMethod
    fun placeDirectCall(phoneNumber: String, promise: Promise) {
        val trimmed = phoneNumber.trim()
        if (trimmed.isEmpty()) {
            promise.resolve(false)
            return
        }

        CallerIdOverlayManager.notePendingOutgoingDial(trimmed)
        val started = launchDialIntent(Intent.ACTION_DIAL, trimmed)
        promise.resolve(started)
    }

    @ReactMethod
    fun checkCalendarPermission(promise: Promise) {
        promise.resolve(FollowUpCalendarManager.hasCalendarPermission(reactApplicationContext))
    }

    @ReactMethod
    fun requestCalendarPermissions(promise: Promise) {
        val calendarPermissions = arrayOf(
            Manifest.permission.READ_CALENDAR,
            Manifest.permission.WRITE_CALENDAR
        )
        if (calendarPermissions.all { hasPermission(it) }) {
            val result = Arguments.createMap().apply {
                putBoolean("granted", true)
                putBoolean("canAskAgain", true)
            }
            promise.resolve(result)
            return
        }
        if (reactApplicationContext.currentActivity == null) {
            val result = Arguments.createMap().apply {
                putBoolean("granted", false)
                putBoolean("canAskAgain", true)
            }
            promise.resolve(result)
            return
        }
        requestPermissionsUnified(
            permissions = calendarPermissions,
            requestCode = REQ_CALENDAR_PERMISSIONS,
            requiredPermissions = calendarPermissions
        ) { granted, canAskAgain ->
            val result = Arguments.createMap().apply {
                putBoolean("granted", granted)
                putBoolean("canAskAgain", canAskAgain)
            }
            promise.resolve(result)
        }
    }

    @ReactMethod
    fun upsertFollowUpCalendarEvent(
        existingCalendarId: String,
        existingEventId: String,
        startAtMs: Double,
        promise: Promise
    ) {
        CallerIdOverlayManager.ioExecutor.execute {
            val syncResult = FollowUpCalendarManager.upsertFollowUpEvent(
                context = reactApplicationContext,
                existingCalendarId = existingCalendarId,
                existingEventId = existingEventId,
                startAtMs = startAtMs.toLong()
            )
            val result = Arguments.createMap().apply {
                putBoolean("ok", syncResult.ok)
                putString("calendarId", syncResult.calendarId)
                putString("eventId", syncResult.eventId)
                putString("errorCode", syncResult.errorCode)
                putString("message", syncResult.message)
            }
            promise.resolve(result)
        }
    }

    @ReactMethod
    fun deleteFollowUpCalendarEvent(existingEventId: String, promise: Promise) {
        CallerIdOverlayManager.ioExecutor.execute {
            val deleted = FollowUpCalendarManager.deleteFollowUpEvent(
                context = reactApplicationContext,
                existingEventId = existingEventId
            )
            promise.resolve(deleted)
        }
    }
}
`;
}

function buildFollowUpCalendarManagerKt(packageName: string): string {
  return `package ${packageName}.callerid

import android.Manifest
import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.content.pm.PackageManager
import android.provider.CalendarContract
import androidx.core.content.ContextCompat
import java.util.TimeZone

data class CalendarSyncResult(
    val ok: Boolean,
    val calendarId: String = "",
    val eventId: String = "",
    val errorCode: String = "",
    val message: String = "",
)

object FollowUpCalendarManager {

    private const val EVENT_TITLE = "Follow-up Pending • Plamani"
    private const val EVENT_DESCRIPTION = "You have a follow-up pending. Please check Plamani."
    private const val EVENT_DURATION_MS = 15L * 60L * 1000L

    fun hasCalendarPermission(context: Context): Boolean {
        val appContext = context.applicationContext
        return ContextCompat.checkSelfPermission(
            appContext,
            Manifest.permission.READ_CALENDAR
        ) == PackageManager.PERMISSION_GRANTED &&
            ContextCompat.checkSelfPermission(
                appContext,
                Manifest.permission.WRITE_CALENDAR
            ) == PackageManager.PERMISSION_GRANTED
    }

    private fun findBestWritableCalendarId(context: Context): Long? {
        val appContext = context.applicationContext
        val projection = arrayOf(
            CalendarContract.Calendars._ID,
            CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL,
            CalendarContract.Calendars.IS_PRIMARY,
            CalendarContract.Calendars.ACCOUNT_TYPE,
            CalendarContract.Calendars.VISIBLE,
            CalendarContract.Calendars.SYNC_EVENTS
        )

        var bestId: Long? = null
        var bestScore = Int.MIN_VALUE

        try {
            appContext.contentResolver.query(
                CalendarContract.Calendars.CONTENT_URI,
                projection,
                null,
                null,
                null
            )?.use { cursor ->
                val idIdx = cursor.getColumnIndex(CalendarContract.Calendars._ID)
                val accessIdx = cursor.getColumnIndex(CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL)
                val primaryIdx = cursor.getColumnIndex(CalendarContract.Calendars.IS_PRIMARY)
                val accountTypeIdx = cursor.getColumnIndex(CalendarContract.Calendars.ACCOUNT_TYPE)
                val visibleIdx = cursor.getColumnIndex(CalendarContract.Calendars.VISIBLE)
                val syncIdx = cursor.getColumnIndex(CalendarContract.Calendars.SYNC_EVENTS)

                while (cursor.moveToNext()) {
                    if (idIdx < 0 || accessIdx < 0) {
                        continue
                    }
                    val calId = cursor.getLong(idIdx)
                    val accessLevel = cursor.getInt(accessIdx)
                    if (calId <= 0L || accessLevel < CalendarContract.Calendars.CAL_ACCESS_CONTRIBUTOR) {
                        continue
                    }

                    val isPrimary = if (primaryIdx >= 0) cursor.getInt(primaryIdx) == 1 else false
                    val accountType = if (accountTypeIdx >= 0) cursor.getString(accountTypeIdx) ?: "" else ""
                    val isVisible = if (visibleIdx >= 0) cursor.getInt(visibleIdx) == 1 else true
                    val isSyncing = if (syncIdx >= 0) cursor.getInt(syncIdx) == 1 else false

                    var score = 0
                    if (accountType == "com.google") score += 100
                    if (isPrimary) score += 50
                    if (isVisible) score += 20
                    if (isSyncing) score += 15
                    if (accessLevel >= CalendarContract.Calendars.CAL_ACCESS_OWNER) score += 10

                    if (score > bestScore) {
                        bestScore = score
                        bestId = calId
                    }
                }
            }
        } catch (_: Exception) {
            return null
        }

        return bestId
    }

    private fun isEventActive(context: Context, eventId: Long): Boolean {
        if (eventId <= 0L) {
            return false
        }
        val appContext = context.applicationContext
        val uri = ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, eventId)
        val projection = arrayOf(
            CalendarContract.Events._ID,
            CalendarContract.Events.DELETED
        )
        return try {
            appContext.contentResolver.query(uri, projection, null, null, null)?.use { cursor ->
                if (!cursor.moveToFirst()) {
                    return@use false
                }
                val deletedIdx = cursor.getColumnIndex(CalendarContract.Events.DELETED)
                val deleted = if (deletedIdx >= 0) cursor.getInt(deletedIdx) else 0
                deleted != 1
            } ?: false
        } catch (_: Exception) {
            false
        }
    }

    private fun replaceEventAlertReminder(context: Context, eventId: Long) {
        val resolver = context.applicationContext.contentResolver
        try {
            resolver.delete(
                CalendarContract.Reminders.CONTENT_URI,
                "${'$'}{CalendarContract.Reminders.EVENT_ID} = ?",
                arrayOf(eventId.toString())
            )
            val reminderValues = ContentValues().apply {
                put(CalendarContract.Reminders.EVENT_ID, eventId)
                put(CalendarContract.Reminders.MINUTES, 0)
                put(CalendarContract.Reminders.METHOD, CalendarContract.Reminders.METHOD_ALERT)
            }
            resolver.insert(CalendarContract.Reminders.CONTENT_URI, reminderValues)
        } catch (_: Exception) {
        }
    }

    fun upsertFollowUpEvent(
        context: Context,
        existingCalendarId: String,
        existingEventId: String,
        startAtMs: Long,
    ): CalendarSyncResult {
        val appContext = context.applicationContext
        if (!hasCalendarPermission(appContext)) {
            return CalendarSyncResult(
                ok = false,
                errorCode = "PERMISSION_DENIED",
                message = "Calendar permission is needed to sync follow-up events."
            )
        }
        if (startAtMs <= 0L) {
            return CalendarSyncResult(
                ok = false,
                errorCode = "INVALID_DATE",
                message = "Please choose a valid follow-up date and time."
            )
        }

        val resolver = appContext.contentResolver
        val parsedEventId = existingEventId.trim().toLongOrNull() ?: -1L
        val timeZoneId = TimeZone.getDefault().id
        val endAtMs = startAtMs + EVENT_DURATION_MS

        if (parsedEventId > 0L && isEventActive(appContext, parsedEventId)) {
            return try {
                val updateValues = ContentValues().apply {
                    put(CalendarContract.Events.TITLE, EVENT_TITLE)
                    put(CalendarContract.Events.DESCRIPTION, EVENT_DESCRIPTION)
                    put(CalendarContract.Events.DTSTART, startAtMs)
                    put(CalendarContract.Events.DTEND, endAtMs)
                    put(CalendarContract.Events.EVENT_TIMEZONE, timeZoneId)
                    put(CalendarContract.Events.HAS_ALARM, 1)
                }
                val eventUri = ContentUris.withAppendedId(
                    CalendarContract.Events.CONTENT_URI,
                    parsedEventId
                )
                val updatedRows = resolver.update(eventUri, updateValues, null, null)
                if (updatedRows > 0) {
                    replaceEventAlertReminder(appContext, parsedEventId)
                    CalendarSyncResult(
                        ok = true,
                        calendarId = existingCalendarId.trim(),
                        eventId = parsedEventId.toString()
                    )
                } else {
                    insertFreshEvent(appContext, startAtMs, endAtMs, timeZoneId)
                }
            } catch (_: Exception) {
                insertFreshEvent(appContext, startAtMs, endAtMs, timeZoneId)
            }
        }

        return insertFreshEvent(appContext, startAtMs, endAtMs, timeZoneId)
    }

    private fun insertFreshEvent(
        appContext: Context,
        startAtMs: Long,
        endAtMs: Long,
        timeZoneId: String,
    ): CalendarSyncResult {
        val targetCalendarId = findBestWritableCalendarId(appContext)
            ?: return CalendarSyncResult(
                ok = false,
                errorCode = "NO_WRITABLE_CALENDAR",
                message = "No writable calendar found on this phone. Sign in to Google Calendar or enable a local calendar."
            )

        return try {
            val values = ContentValues().apply {
                put(CalendarContract.Events.CALENDAR_ID, targetCalendarId)
                put(CalendarContract.Events.TITLE, EVENT_TITLE)
                put(CalendarContract.Events.DESCRIPTION, EVENT_DESCRIPTION)
                put(CalendarContract.Events.DTSTART, startAtMs)
                put(CalendarContract.Events.DTEND, endAtMs)
                put(CalendarContract.Events.EVENT_TIMEZONE, timeZoneId)
                put(CalendarContract.Events.HAS_ALARM, 1)
            }
            val insertedUri =
                appContext.contentResolver.insert(CalendarContract.Events.CONTENT_URI, values)
            val newEventId = insertedUri?.let { ContentUris.parseId(it) } ?: -1L
            if (newEventId <= 0L) {
                return CalendarSyncResult(
                    ok = false,
                    errorCode = "INSERT_FAILED",
                    message = "Unable to add the follow-up event to your Calendar."
                )
            }
            replaceEventAlertReminder(appContext, newEventId)
            CalendarSyncResult(
                ok = true,
                calendarId = targetCalendarId.toString(),
                eventId = newEventId.toString()
            )
        } catch (_: Exception) {
            CalendarSyncResult(
                ok = false,
                errorCode = "INSERT_FAILED",
                message = "Unable to add the follow-up event to your Calendar."
            )
        }
    }

    fun deleteFollowUpEvent(context: Context, existingEventId: String): Boolean {
        val eventId = existingEventId.trim().toLongOrNull() ?: return true
        if (eventId <= 0L) {
            return true
        }
        val appContext = context.applicationContext
        if (!hasCalendarPermission(appContext)) {
            return false
        }
        return try {
            val eventUri = ContentUris.withAppendedId(
                CalendarContract.Events.CONTENT_URI,
                eventId
            )
            // Standard non-syncadapter delete marks the event deleted so synced accounts (e.g. Google Calendar) remove it too.
            appContext.contentResolver.delete(eventUri, null, null)
            true
        } catch (_: Exception) {
            false
        }
    }
}
`;
}

function buildCallerIdPackageKt(packageName: string): string {
  return `package ${packageName}.callerid

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class CallerIdPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
        return listOf(CallerIdModule(reactContext))
    }

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
        return emptyList()
    }
}
`;
}

const IOS_CALLER_ID_MODULE_SWIFT = `import CallKit
import Foundation
import React
import UIKit

@objc(CallerIdModule)
class CallerIdModule: NSObject {

  private static let appGroupId = "${APP_GROUP_ID}"
  private static let directoryFileName = "caller_directory.json"

  private var extensionIdentifier: String {
    let mainBundleId = Bundle.main.bundleIdentifier ?? "com.plamani.app"
    return "\\(mainBundleId).${IOS_EXTENSION_NAME}"
  }

  private var sharedDirectoryUrl: URL? {
    FileManager.default
      .containerURL(forSecurityApplicationGroupIdentifier: CallerIdModule.appGroupId)?
      .appendingPathComponent(CallerIdModule.directoryFileName)
  }

  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }

  @objc
  func getStatus(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    CXCallDirectoryManager.sharedInstance.getEnabledStatusForExtension(
      withIdentifier: extensionIdentifier
    ) { status, _ in
      resolve([
        "hasCallScreeningRole": false,
        "hasOverlayPermission": false,
        "callDirectoryEnabled": status == .enabled,
      ])
    }
  }

  @objc
  func openCallDirectorySettings(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    if #available(iOS 13.4, *) {
      CXCallDirectoryManager.sharedInstance.openSettings { error in
        resolve(error == nil)
      }
      return
    }

    DispatchQueue.main.async {
      guard let url = URL(string: UIApplication.openSettingsURLString) else {
        resolve(false)
        return
      }
      UIApplication.shared.open(url, options: [:]) { opened in
        resolve(opened)
      }
    }
  }

  @objc
  func syncDirectory(
    _ entriesJson: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard let fileUrl = sharedDirectoryUrl else {
      resolve(false)
      return
    }

    do {
      guard let rawData = entriesJson.data(using: .utf8),
        let jsonArray = try JSONSerialization.jsonObject(with: rawData) as? [[String: Any]]
      else {
        resolve(false)
        return
      }

      var normalizedEntries: [[String: Any]] = []
      var seenNumbers = Set<Int64>()

      let sortedPairs: [(Int64, String)] = jsonArray.compactMap { item in
        let phoneString = item["phoneInt64"] as? String ?? ""
        let label = item["label"] as? String ?? ""
        guard let num = Int64(phoneString), num > 0, !label.isEmpty else {
          return nil
        }
        return (num, label)
      }.sorted { $0.0 < $1.0 }

      for (phoneInt64, label) in sortedPairs where !seenNumbers.contains(phoneInt64) {
        seenNumbers.insert(phoneInt64)
        normalizedEntries.append([
          "phoneInt64": phoneInt64,
          "label": label,
        ])
      }

      let encoded = try JSONSerialization.data(withJSONObject: normalizedEntries)
      try encoded.write(to: fileUrl, options: .atomic)

      CXCallDirectoryManager.sharedInstance.reloadExtension(
        withIdentifier: extensionIdentifier
      ) { _ in
        resolve(true)
      }
    } catch {
      resolve(false)
    }
  }

  @objc
  func clearDirectory(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard let fileUrl = sharedDirectoryUrl else {
      resolve(false)
      return
    }

    do {
      let emptyData = "[]".data(using: .utf8) ?? Data()
      try emptyData.write(to: fileUrl, options: .atomic)
      CXCallDirectoryManager.sharedInstance.reloadExtension(
        withIdentifier: extensionIdentifier
      ) { _ in
        resolve(true)
      }
    } catch {
      resolve(false)
    }
  }
}
`;

const IOS_CALLER_ID_BRIDGE_M = `#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(CallerIdModule, NSObject)

RCT_EXTERN_METHOD(getStatus:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(openCallDirectorySettings:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(syncDirectory:(NSString *)entriesJson
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

RCT_EXTERN_METHOD(clearDirectory:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)

@end
`;

const IOS_CALL_DIRECTORY_HANDLER_SWIFT = `import CallKit
import Foundation

class CallDirectoryHandler: CXCallDirectoryProvider {

  private static let appGroupId = "${APP_GROUP_ID}"
  private static let directoryFileName = "caller_directory.json"

  override func beginRequest(with context: CXCallDirectoryExtensionContext) {
    context.delegate = self

    addAllIdentificationPhoneNumbers(to: context)
    context.completeRequest()
  }

  private func addAllIdentificationPhoneNumbers(to context: CXCallDirectoryExtensionContext) {
    guard
      let containerUrl = FileManager.default.containerURL(
        forSecurityApplicationGroupIdentifier: CallDirectoryHandler.appGroupId
      )
    else {
      return
    }

    let fileUrl = containerUrl.appendingPathComponent(CallDirectoryHandler.directoryFileName)
    guard
      let data = try? Data(contentsOf: fileUrl),
      let entries = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]]
    else {
      return
    }

    var sortedEntries: [(CXCallDirectoryPhoneNumber, String)] = []
    sortedEntries.reserveCapacity(entries.count)

    for entry in entries {
      let label = entry["label"] as? String ?? ""
      guard !label.isEmpty else { continue }

      if let num = entry["phoneInt64"] as? NSNumber {
        let phoneNumber = num.int64Value
        if phoneNumber > 0 {
          sortedEntries.append((phoneNumber, label))
        }
      } else if let str = entry["phoneInt64"] as? String, let phoneNumber = Int64(str), phoneNumber > 0 {
        sortedEntries.append((phoneNumber, label))
      }
    }

    sortedEntries.sort { $0.0 < $1.0 }

    var lastInserted: Int64 = -1
    for (phoneNumber, label) in sortedEntries where phoneNumber > lastInserted {
      lastInserted = phoneNumber
      context.addIdentificationEntry(
        withNextSequentialPhoneNumber: phoneNumber,
        label: label
      )
    }
  }
}

extension CallDirectoryHandler: CXCallDirectoryExtensionContextDelegate {
  func requestFailed(for extensionContext: CXCallDirectoryExtensionContext, withError error: Error) {
    // Extension request failures are handled gracefully by CallKit on next reload.
  }
}
`;

const IOS_EXTENSION_INFO_PLIST = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>$(DEVELOPMENT_LANGUAGE)</string>
  <key>CFBundleDisplayName</key>
  <string>${IOS_EXTENSION_NAME}</string>
  <key>CFBundleExecutable</key>
  <string>$(EXECUTABLE_NAME)</string>
  <key>CFBundleIdentifier</key>
  <string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>$(PRODUCT_NAME)</string>
  <key>CFBundlePackageType</key>
  <string>$(PRODUCT_BUNDLE_PACKAGE_TYPE)</string>
  <key>CFBundleShortVersionString</key>
  <string>$(MARKETING_VERSION)</string>
  <key>CFBundleVersion</key>
  <string>$(CURRENT_PROJECT_VERSION)</string>
  <key>NSExtension</key>
  <dict>
    <key>NSExtensionPointIdentifier</key>
    <string>com.apple.callkit.call-directory</string>
    <key>NSExtensionPrincipalClass</key>
    <string>$(PRODUCT_MODULE_NAME).CallDirectoryHandler</string>
  </dict>
</dict>
</plist>
`;

const IOS_EXTENSION_ENTITLEMENTS = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>com.apple.security.application-groups</key>
  <array>
    <string>${APP_GROUP_ID}</string>
  </array>
</dict>
</plist>
`;

interface MinimalBuildConfig {
  isa?: string;
  name?: string;
  buildSettings?: Record<string, string | string[]>;
}

interface MinimalTargetResult {
  uuid: string;
  pbxNativeTarget?: {
    buildConfigurationList?: string;
  };
}

interface MinimalXcodeProject {
  pbxTargetByName: (name: string) => unknown;
  hasFile: (filePath: string) => unknown;
  findPBXGroupKey: (criteria: { name?: string; path?: string }) => string | undefined;
  pbxCreateGroup: (name: string, pathName?: string) => string;
  addTarget: (
    name: string,
    type: string,
    subfolder?: string,
    bundleId?: string
  ) => MinimalTargetResult;
  pbxGroupByName: (name: string) => { path?: string } | null | undefined;
  addPbxGroup: (
    filePathsArray: string[],
    name: string,
    path: string
  ) => { uuid: string };
  addToPbxGroup: (fileRef: string, groupKey: string) => void;
  addBuildPhase: (
    filePathsArray: string[],
    buildPhaseType: string,
    comment: string,
    target?: string
  ) => unknown;
  addSourceFile: (
    path: string,
    opt: Record<string, string>,
    group?: string
  ) => unknown;
  addFile: (
    filePath: string,
    group?: string,
    opt?: Record<string, unknown>
  ) => unknown;
  addFramework: (fpath: string, opt?: Record<string, unknown>) => unknown;
  pbxXCBuildConfigurationSection: () => Record<string, MinimalBuildConfig | string>;
  getFirstTarget: () => { uuid: string };
  getFirstProject: () => {
    firstProject?: {
      mainGroup?: string;
    };
  };
  hash?: {
    project?: {
      objects?: Record<string, Record<string, unknown>>;
    };
  };
}

const withAndroidCallerId: ConfigPlugin = (config) => {
  config = withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults;
    AndroidConfig.Permissions.ensurePermission(
      manifest,
      'android.permission.READ_PHONE_STATE'
    );
    AndroidConfig.Permissions.ensurePermission(
      manifest,
      'android.permission.READ_CALL_LOG'
    );
    AndroidConfig.Permissions.ensurePermission(
      manifest,
      'android.permission.SYSTEM_ALERT_WINDOW'
    );
    AndroidConfig.Permissions.ensurePermission(
      manifest,
      'android.permission.POST_NOTIFICATIONS'
    );
    AndroidConfig.Permissions.ensurePermission(
      manifest,
      'android.permission.READ_CALENDAR'
    );
    AndroidConfig.Permissions.ensurePermission(
      manifest,
      'android.permission.WRITE_CALENDAR'
    );

    const mainApp = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
    const existingServices = mainApp.service ?? [];
    const alreadyAdded = existingServices.some(
      (svc) => svc.$?.['android:name'] === '.callerid.VendorCallScreeningService'
    );

    if (!alreadyAdded) {
      existingServices.push({
        $: {
          'android:name': '.callerid.VendorCallScreeningService',
          'android:permission': 'android.permission.BIND_SCREENING_SERVICE',
          'android:exported': 'true',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.telecom.CallScreeningService',
                },
              },
            ],
          },
        ],
      });
      mainApp.service = existingServices;
    }

    const existingReceivers = mainApp.receiver ?? [];
    const receiverAdded = existingReceivers.some(
      (rcv) => rcv.$?.['android:name'] === '.callerid.CallStateReceiver'
    );

    if (!receiverAdded) {
      existingReceivers.push({
        $: {
          'android:name': '.callerid.CallStateReceiver',
          'android:exported': 'true',
          'android:enabled': 'true',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.intent.action.PHONE_STATE',
                },
              },
            ],
          },
        ],
      });
      mainApp.receiver = existingReceivers;
    }

    return mod;
  });

  config = withMainApplication(config, (mod) => {
    const packageName = mod.android?.package ?? 'com.plamani.app';
    let contents = mod.modResults.contents;

    const importLine = `import ${packageName}.callerid.CallerIdPackage`;
    if (!contents.includes(importLine)) {
      contents = contents.replace(
        'import com.facebook.react.PackageList',
        `import com.facebook.react.PackageList\n${importLine}`
      );
    }

    if (!contents.includes('add(CallerIdPackage())')) {
      contents = contents.replace(
        'PackageList(this).packages.apply {',
        'PackageList(this).packages.apply {\n          add(CallerIdPackage())'
      );
    }

    mod.modResults.contents = contents;
    return mod;
  });

  config = withDangerousMod(config, [
    'android',
    async (mod) => {
      const packageName = mod.android?.package ?? 'com.plamani.app';
      const packagePath = packageName.replace(/\./g, path.sep);
      const androidMainDir = path.join(
        mod.modRequest.platformProjectRoot,
        'app',
        'src',
        'main'
      );

      const callerIdDir = path.join(androidMainDir, 'java', packagePath, 'callerid');
      fs.mkdirSync(callerIdDir, { recursive: true });
      fs.writeFileSync(
        path.join(callerIdDir, 'CallerIdOverlayManager.kt'),
        buildCallerIdOverlayManagerKt(packageName),
        'utf8'
      );
      fs.writeFileSync(
        path.join(callerIdDir, 'CallStateReceiver.kt'),
        buildCallStateReceiverKt(packageName),
        'utf8'
      );
      fs.writeFileSync(
        path.join(callerIdDir, 'VendorCallScreeningService.kt'),
        buildVendorCallScreeningServiceKt(packageName),
        'utf8'
      );
      fs.writeFileSync(
        path.join(callerIdDir, 'CallerIdModule.kt'),
        buildCallerIdModuleKt(packageName),
        'utf8'
      );
      fs.writeFileSync(
        path.join(callerIdDir, 'CallerIdPackage.kt'),
        buildCallerIdPackageKt(packageName),
        'utf8'
      );
      fs.writeFileSync(
        path.join(callerIdDir, 'FollowUpCalendarManager.kt'),
        buildFollowUpCalendarManagerKt(packageName),
        'utf8'
      );

      const layoutDir = path.join(androidMainDir, 'res', 'layout');
      const drawableDir = path.join(androidMainDir, 'res', 'drawable');
      const drawableNodpiDir = path.join(androidMainDir, 'res', 'drawable-nodpi');
      fs.mkdirSync(layoutDir, { recursive: true });
      fs.mkdirSync(drawableDir, { recursive: true });
      fs.mkdirSync(drawableNodpiDir, { recursive: true });

      const splashIconAssetPath = path.join(
        mod.modRequest.projectRoot,
        'assets',
        'splash-icon.png'
      );
      const fallbackHeaderLogoPath = path.join(
        mod.modRequest.projectRoot,
        'assets',
        'logo',
        'icon-512.png'
      );
      const sourceLogoPath = fs.existsSync(splashIconAssetPath)
        ? splashIconAssetPath
        : fallbackHeaderLogoPath;
      if (fs.existsSync(sourceLogoPath)) {
        fs.copyFileSync(
          sourceLogoPath,
          path.join(drawableNodpiDir, 'plamani_caller_logo.png')
        );
      }

      fs.writeFileSync(
        path.join(layoutDir, 'overlay_vendor_caller_id.xml'),
        OVERLAY_LAYOUT_XML,
        'utf8'
      );
      fs.writeFileSync(
        path.join(drawableDir, 'overlay_vendor_card_bg.xml'),
        OVERLAY_CARD_BG_XML,
        'utf8'
      );
      fs.writeFileSync(
        path.join(drawableDir, 'overlay_badge_bg.xml'),
        OVERLAY_BADGE_BG_XML,
        'utf8'
      );
      fs.writeFileSync(
        path.join(drawableDir, 'ic_caller_id_notification.xml'),
        CALLER_ID_NOTIFICATION_ICON_XML,
        'utf8'
      );

      return mod;
    },
  ]);

  return config;
};

const withIosCallerId: ConfigPlugin = (config) => {
  config = withEntitlementsPlist(config, (mod) => {
    const existingGroups = Array.isArray(mod.modResults['com.apple.security.application-groups'])
      ? (mod.modResults['com.apple.security.application-groups'] as string[])
      : [];
    if (!existingGroups.includes(APP_GROUP_ID)) {
      mod.modResults['com.apple.security.application-groups'] = [
        ...existingGroups,
        APP_GROUP_ID,
      ];
    }
    return mod;
  });

  config = withDangerousMod(config, [
    'ios',
    async (mod) => {
      const iosRoot = mod.modRequest.platformProjectRoot;
      const appName = mod.modRequest.projectName ?? 'Plamani';
      const appDir = path.join(iosRoot, appName);
      const extDir = path.join(iosRoot, IOS_EXTENSION_NAME);

      fs.mkdirSync(appDir, { recursive: true });
      fs.mkdirSync(extDir, { recursive: true });

      fs.writeFileSync(
        path.join(appDir, 'CallerIdModule.swift'),
        IOS_CALLER_ID_MODULE_SWIFT,
        'utf8'
      );
      fs.writeFileSync(
        path.join(appDir, 'CallerIdModuleBridge.m'),
        IOS_CALLER_ID_BRIDGE_M,
        'utf8'
      );

      const bridgingHeaderPath = path.join(appDir, `${appName}-Bridging-Header.h`);
      if (fs.existsSync(bridgingHeaderPath)) {
        const headerContents = fs.readFileSync(bridgingHeaderPath, 'utf8');
        if (!headerContents.includes('<React/RCTBridgeModule.h>')) {
          fs.writeFileSync(
            bridgingHeaderPath,
            `${headerContents.trimEnd()}\n#import <React/RCTBridgeModule.h>\n`,
            'utf8'
          );
        }
      }

      fs.writeFileSync(
        path.join(extDir, 'CallDirectoryHandler.swift'),
        IOS_CALL_DIRECTORY_HANDLER_SWIFT,
        'utf8'
      );
      fs.writeFileSync(
        path.join(extDir, `${IOS_EXTENSION_NAME}-Info.plist`),
        IOS_EXTENSION_INFO_PLIST,
        'utf8'
      );
      fs.writeFileSync(
        path.join(extDir, `${IOS_EXTENSION_NAME}.entitlements`),
        IOS_EXTENSION_ENTITLEMENTS,
        'utf8'
      );

      return mod;
    },
  ]);

  config = withXcodeProject(config, (mod) => {
    const xcodeProject = mod.modResults as MinimalXcodeProject;
    const appName = mod.modRequest.projectName ?? 'Plamani';
    const mainBundleId = mod.ios?.bundleIdentifier ?? 'com.plamani.app';
    const extBundleId = `${mainBundleId}.${IOS_EXTENSION_NAME}`;

    // 1. Ensure PBXVariantGroup is initialized before adding any files or targets
    xcodeProject.hash = xcodeProject.hash || {};
    xcodeProject.hash.project = xcodeProject.hash.project || {};
    xcodeProject.hash.project.objects = xcodeProject.hash.project.objects || {};
    xcodeProject.hash.project.objects['PBXVariantGroup'] =
      xcodeProject.hash.project.objects['PBXVariantGroup'] || {};

    const mainTargetUuid = xcodeProject.getFirstTarget().uuid;
    const mainGroup = xcodeProject.getFirstProject().firstProject?.mainGroup;

    // 2. Create or look up explicit PBXGroup key for main app files
    let appGroupKey =
      xcodeProject.findPBXGroupKey({ name: appName }) ??
      xcodeProject.findPBXGroupKey({ path: appName });
    if (!appGroupKey) {
      appGroupKey = xcodeProject.pbxCreateGroup(appName, appName);
      if (mainGroup) {
        xcodeProject.addToPbxGroup(appGroupKey, mainGroup);
      }
    }

    // Register main app native module files idempotently using appGroupKey
    const swiftBridgePath = `${appName}/CallerIdModule.swift`;
    if (!xcodeProject.hasFile(swiftBridgePath)) {
      xcodeProject.addSourceFile(
        swiftBridgePath,
        { target: mainTargetUuid },
        appGroupKey
      );
    }

    const objcBridgePath = `${appName}/CallerIdModuleBridge.m`;
    if (!xcodeProject.hasFile(objcBridgePath)) {
      xcodeProject.addSourceFile(
        objcBridgePath,
        { target: mainTargetUuid },
        appGroupKey
      );
    }

    xcodeProject.addFramework('CallKit.framework', { target: mainTargetUuid });

    // Create Call Directory App Extension target once
    if (!xcodeProject.pbxTargetByName(IOS_EXTENSION_NAME)) {
      const extTarget = xcodeProject.addTarget(
        IOS_EXTENSION_NAME,
        'app_extension',
        IOS_EXTENSION_NAME,
        extBundleId
      );

      // Create or look up explicit PBXGroup key for VendorCallDirectoryExtension files
      let extGroupKey = xcodeProject.findPBXGroupKey({ name: IOS_EXTENSION_NAME });
      if (!extGroupKey) {
        extGroupKey = xcodeProject.pbxCreateGroup(IOS_EXTENSION_NAME, IOS_EXTENSION_NAME);
        if (mainGroup) {
          xcodeProject.addToPbxGroup(extGroupKey, mainGroup);
        }
      }

      // Ensure PBXSourcesBuildPhase and PBXFrameworksBuildPhase are explicitly attached
      xcodeProject.addBuildPhase(
        [],
        'PBXSourcesBuildPhase',
        'Sources',
        extTarget.uuid
      );
      xcodeProject.addBuildPhase(
        [],
        'PBXFrameworksBuildPhase',
        'Frameworks',
        extTarget.uuid
      );

      // Add extension source file with explicit extGroupKey
      const extSourcePath = `${IOS_EXTENSION_NAME}/CallDirectoryHandler.swift`;
      if (!xcodeProject.hasFile(extSourcePath)) {
        xcodeProject.addSourceFile(
          extSourcePath,
          { target: extTarget.uuid },
          extGroupKey
        );
      }

      // Also add Info.plist and entitlements to extension group
      xcodeProject.addFile(
        `${IOS_EXTENSION_NAME}/${IOS_EXTENSION_NAME}-Info.plist`,
        extGroupKey
      );
      xcodeProject.addFile(
        `${IOS_EXTENSION_NAME}/${IOS_EXTENSION_NAME}.entitlements`,
        extGroupKey
      );

      xcodeProject.addFramework('CallKit.framework', { target: extTarget.uuid });

      const configListUuid = extTarget.pbxNativeTarget?.buildConfigurationList;
      const configLists = xcodeProject.hash?.project?.objects?.XCConfigurationList;
      const configListEntry =
        configListUuid && configLists
          ? (configLists[configListUuid] as
              | { buildConfigurations?: Array<{ value: string }> }
              | undefined)
          : undefined;
      const extConfigIds = new Set(
        (configListEntry?.buildConfigurations ?? []).map((c) => c.value)
      );

      const buildConfigs = xcodeProject.pbxXCBuildConfigurationSection();
      for (const [key, value] of Object.entries(buildConfigs)) {
        if (!extConfigIds.has(key) || typeof value === 'string' || !value.buildSettings) {
          continue;
        }
        value.buildSettings.CODE_SIGN_ENTITLEMENTS = `"${IOS_EXTENSION_NAME}/${IOS_EXTENSION_NAME}.entitlements"`;
        value.buildSettings.INFOPLIST_FILE = `"${IOS_EXTENSION_NAME}/${IOS_EXTENSION_NAME}-Info.plist"`;
        value.buildSettings.SWIFT_VERSION = '5.0';
        value.buildSettings.IPHONEOS_DEPLOYMENT_TARGET = '15.1';
        value.buildSettings.TARGETED_DEVICE_FAMILY = '"1,2"';
        value.buildSettings.APPLICATION_EXTENSION_API_ONLY = 'YES';
      }
    }

    return mod;
  });

  return config;
};

const withNativeCallerId: ConfigPlugin = (config) => {
  config = withAndroidCallerId(config);
  config = withIosCallerId(config);
  return config;
};

export default withNativeCallerId;
