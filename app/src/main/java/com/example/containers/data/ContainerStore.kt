package com.example.containers.data

import android.content.Context
import org.json.JSONObject
import java.io.File

class ContainerStore(context: Context) {
    private val root = File(context.filesDir, "containers").also { it.mkdirs() }
    private val lastId = File(root, ".last-id")

    private fun dirOf(id: Int) = File(root, id.toString())
    private fun cfgOf(id: Int) = File(dirOf(id), "config.json")

    private fun ids(): List<Int> = root.listFiles()?.mapNotNull { it.name.toIntOrNull() } ?: emptyList()

    fun list(): List<Container> = ids().mapNotNull { get(it) }.sortedBy { it.id }

    fun get(id: Int): Container? = try {
        val j = JSONObject(cfgOf(id).readText())
        normalize(
            Container(
                id = id,
                name = j.optString("name"),
                country = j.optString("country"),
                lang = j.optString("lang"),
                timezone = j.optString("timezone"),
                geo = j.optString("geo"),
                homepage = j.optString("homepage"),
            )
        )
    } catch (e: Exception) {
        null
    }

    fun create(template: Container, count: Int) {
        val used = lastId.takeIf { it.exists() }?.readText()?.trim()?.toIntOrNull() ?: 0
        var id = maxOf(ids().maxOrNull() ?: 0, used)
        repeat(count.coerceIn(1, 50)) {
            id++
            val prefix = template.name.trim().ifBlank { "Browser" }
            save(normalize(template.copy(id = id, name = "$prefix $id")))
        }
        lastId.writeText(id.toString())
    }

    fun update(c: Container) {
        if (cfgOf(c.id).exists()) save(normalize(c))
    }

    fun delete(id: Int): Boolean = dirOf(id).deleteRecursively()

    private fun save(c: Container) {
        dirOf(c.id).mkdirs()
        val j = JSONObject()
            .put("name", c.name)
            .put("country", c.country)
            .put("lang", c.lang)
            .put("timezone", c.timezone)
            .put("geo", c.geo)
            .put("homepage", c.homepage)
        cfgOf(c.id).writeText(j.toString(2))
    }

    private fun normalize(c: Container) = Container(
        id = c.id,
        name = c.name.trim().ifBlank { "Browser" },
        country = c.country.ifBlank { "US" },
        lang = c.lang.ifBlank { "en-US" },
        timezone = c.timezone.ifBlank { "America/New_York" },
        geo = if (c.geo == "ask") "ask" else "deny",
        homepage = c.homepage.trim(),
    )
}
