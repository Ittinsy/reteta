package com.example.containers

import android.content.Context
import androidx.webkit.ProfileStore
import androidx.webkit.WebViewFeature
import java.io.File

object Profiles {
    private val REQUIRED = listOf(
        WebViewFeature.MULTI_PROFILE,
        WebViewFeature.DOCUMENT_START_SCRIPT,
        WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST,
    )

    fun name(id: Int) = "c$id"

    fun supported() = REQUIRED.all { WebViewFeature.isFeatureSupported(it) }

    fun delete(context: Context, id: Int) {
        if (!supported()) return
        if (!tryDelete(name(id))) pending(context).appendText(name(id) + "\n")
    }

    fun purgePending(context: Context) {
        val file = pending(context)
        if (!file.exists() || !supported()) return
        val left = file.readLines().filter { it.isNotBlank() }.filterNot { tryDelete(it) }
        if (left.isEmpty()) file.delete() else file.writeText(left.joinToString("\n", postfix = "\n"))
    }

    private fun tryDelete(name: String) = try {
        ProfileStore.getInstance().deleteProfile(name)
        true
    } catch (e: IllegalStateException) {
        false
    }

    private fun pending(context: Context) = File(context.filesDir, "pending-profiles")
}
