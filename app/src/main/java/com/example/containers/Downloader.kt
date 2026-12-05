package com.example.containers

import android.content.ContentValues
import android.content.Context
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.webkit.URLUtil
import android.widget.Toast
import com.example.containers.data.Entry
import com.example.containers.data.EntryFile
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class Downloader(context: Context, private val records: EntryFile) {
    private val app = context.applicationContext
    private val pool = Executors.newFixedThreadPool(2)
    private val main = Handler(Looper.getMainLooper())

    fun start(url: String, userAgent: String, disposition: String, mime: String, referer: String, cookie: String) {
        val entry = Entry(URLUtil.guessFileName(url, disposition, mime), url, System.currentTimeMillis(), state = Entry.RUNNING)
        records.add(entry)
        pool.execute {
            val done = try {
                entry.uri = fetch(entry.title, url, userAgent, mime, referer, cookie)
                true
            } catch (e: Exception) {
                false
            }
            main.post {
                entry.state = if (done) Entry.DONE else Entry.FAILED
                records.save()
                Toast.makeText(app, if (done) "Saved to Downloads: ${entry.title}" else "Download failed: ${entry.title}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    fun shutdown() {
        pool.shutdown()
    }

    private fun fetch(name: String, url: String, userAgent: String, mime: String, referer: String, cookie: String): String {
        val conn = URL(url).openConnection() as HttpURLConnection
        conn.connectTimeout = 15000
        conn.readTimeout = 30000
        conn.setRequestProperty("User-Agent", userAgent)
        if (referer.isNotEmpty()) conn.setRequestProperty("Referer", referer)
        if (cookie.isNotEmpty()) conn.setRequestProperty("Cookie", cookie)
        try {
            if (conn.responseCode !in 200..299) throw IOException("HTTP ${conn.responseCode}")
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, name)
                put(MediaStore.Downloads.MIME_TYPE, mime)
                put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                put(MediaStore.Downloads.IS_PENDING, 1)
            }
            val resolver = app.contentResolver
            val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: throw IOException("insert")
            try {
                val out = resolver.openOutputStream(uri) ?: throw IOException("open")
                out.use { sink -> conn.inputStream.use { it.copyTo(sink) } }
                values.clear()
                values.put(MediaStore.Downloads.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
            } catch (e: Exception) {
                resolver.delete(uri, null, null)
                throw e
            }
            return uri.toString()
        } finally {
            conn.disconnect()
        }
    }
}
