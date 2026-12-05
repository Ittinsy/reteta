package com.example.containers

import android.content.Context
import android.os.LocaleList
import com.example.containers.data.Container
import org.json.JSONArray
import org.json.JSONObject

object Spoof {
    private val PLATFORM = Regex("\\(Linux; Android [^)]*\\)")
    private val CHROME_VERSION = Regex("Chrome/(\\d+)[.\\d]*")

    fun userAgent(base: String): String = base
        .replace(PLATFORM, "(Linux; Android 10; K)")
        .replace(" Version/4.0", "")
        .replace(CHROME_VERSION) { "Chrome/${it.groupValues[1]}.0.0.0" }

    private fun tags(c: Container) = listOf(c.lang, c.lang.substringBefore('-')).distinct()

    fun applyLocale(c: Container) {
        LocaleList.setDefault(LocaleList.forLanguageTags(tags(c).joinToString(",")))
    }

    fun script(context: Context, c: Container): String =
        context.assets.open("spoof.js").bufferedReader().use { it.readText() }
            .replace("__TZ__", JSONObject.quote(c.timezone))
            .replace("__LANGS__", JSONArray(tags(c)).toString())
}
