package com.example.containers.data

data class Container(
    val id: Int,
    val name: String,
    val country: String = "US",
    val lang: String = "en-US",
    val timezone: String = "America/New_York",
    val geo: String = "deny",
    val homepage: String = "",
    val slot: Int = 0,
    val seed: Int = 0,
)
