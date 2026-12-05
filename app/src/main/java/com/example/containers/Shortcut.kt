package com.example.containers

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.widget.Toast
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.graphics.drawable.IconCompat
import com.example.containers.data.Container

object Shortcut {
    private fun idOf(id: Int) = "container-$id"

    fun pin(context: Context, c: Container) {
        if (!ShortcutManagerCompat.isRequestPinShortcutSupported(context)) {
            Toast.makeText(context, "This launcher does not support pinned shortcuts", Toast.LENGTH_SHORT).show()
            return
        }
        val info = ShortcutInfoCompat.Builder(context, idOf(c.id))
            .setShortLabel(c.name)
            .setIcon(icon(c))
            .setIntent(ContainerRuntime.intent(context, c))
            .build()
        ShortcutManagerCompat.requestPinShortcut(context, info, null)
    }

    fun disable(context: Context, id: Int) {
        ShortcutManagerCompat.disableShortcuts(context, listOf(idOf(id)), "This container was deleted")
    }

    private fun icon(c: Container): IconCompat {
        val size = 432
        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        canvas.drawColor(Color.HSVToColor(floatArrayOf((c.slot * 47 % 360).toFloat(), 0.55f, 0.75f)))
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = size * 0.4f
            textAlign = Paint.Align.CENTER
            typeface = Typeface.DEFAULT_BOLD
        }
        canvas.drawText(c.slot.toString(), size / 2f, size / 2f - (paint.descent() + paint.ascent()) / 2f, paint)
        return IconCompat.createWithAdaptiveBitmap(bitmap)
    }
}
