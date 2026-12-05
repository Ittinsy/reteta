package com.example.containers.data

/**
 * One container = one isolated browsing identity.
 * Only fields that can actually be honoured on Android are kept here.
 */
data class Container(
    val id: Int,
    val name: String,
    val country: String = "US",            // preset code, or "custom"
    val lang: String = "en-US",
    val timezone: String = "America/New_York",
    val geo: String = "deny",              // "deny" | "ask"
    val homepage: String = "",
)
