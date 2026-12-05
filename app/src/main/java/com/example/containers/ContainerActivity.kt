package com.example.containers

import android.Manifest
import android.app.ActivityManager
import android.app.AlertDialog
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Bundle
import android.text.InputType
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.ProfileStore
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewCompat
import com.example.containers.data.Container
import com.example.containers.data.ContainerStore

class ContainerActivity : ComponentActivity() {
    private var containerId = -1
    private var webView: WebView? = null
    private var cookies: CookieManager? = null
    private var geoRequest: Pair<String, GeolocationPermissions.Callback>? = null

    private val locationPermission =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
            geoRequest?.let { (origin, callback) -> callback.invoke(origin, result.values.any { it }, false) }
            geoRequest = null
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT),
        )

        containerId = intent.getIntExtra(ContainerRuntime.EXTRA_ID, -1)
        val container = ContainerStore(applicationContext).get(containerId)
        if (container == null) {
            finish()
            return
        }
        if (!Profiles.supported()) {
            val pkg = WebViewCompat.getCurrentWebViewPackage(this)
            val text = "WebView ${pkg?.packageName} ${pkg?.versionName} missing: ${Profiles.missing().joinToString()}"
            Toast.makeText(this, text, Toast.LENGTH_LONG).show()
            finish()
            return
        }

        @Suppress("DEPRECATION")
        setTaskDescription(ActivityManager.TaskDescription(container.name))
        ContainerRuntime.register(containerId, this)

        Spoof.applyLocale(container)
        val profile = ProfileStore.getInstance().getOrCreateProfile(Profiles.name(container.id))
        val view = WebView(this)
        WebViewCompat.setProfile(view, profile.name)
        cookies = profile.cookieManager
        webView = view

        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            userAgentString = Spoof.userAgent(WebSettings.getDefaultUserAgent(this@ContainerActivity))
        }
        WebSettingsCompat.setRequestedWithHeaderOriginAllowList(view.settings, emptySet())
        WebViewCompat.addDocumentStartJavaScript(view, Spoof.script(this, container), setOf("*"))

        val bar = addressBar(view)
        val progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            visibility = View.GONE
        }
        view.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(v: WebView, request: WebResourceRequest): Boolean {
                val scheme = request.url.scheme
                return scheme != "http" && scheme != "https"
            }

            override fun doUpdateVisitedHistory(v: WebView, url: String, isReload: Boolean) {
                if (!bar.hasFocus()) bar.setText(url)
            }
        }
        view.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(v: WebView, newProgress: Int) {
                progress.progress = newProgress
                progress.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
            }

            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                askLocation(container, origin, callback)
            }
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.WHITE)
            addView(bar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
            addView(progress, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3)))
            addView(view, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        }
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        setContentView(root)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (view.canGoBack()) {
                    view.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        if (container.homepage.isNotBlank()) view.loadUrl(withScheme(container.homepage))
    }

    override fun onStop() {
        cookies?.flush()
        super.onStop()
    }

    override fun onDestroy() {
        release()
        ContainerRuntime.unregister(containerId, this)
        super.onDestroy()
    }

    fun release() {
        val view = webView ?: return
        webView = null
        (view.parent as? ViewGroup)?.removeView(view)
        view.destroy()
    }

    private fun addressBar(view: WebView): EditText = EditText(this).apply {
        setSingleLine()
        inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
        imeOptions = EditorInfo.IME_ACTION_GO or EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING
        hint = "Address"
        setPadding(dp(12), dp(10), dp(12), dp(10))
        setOnEditorActionListener { v, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_GO) {
                view.loadUrl(withScheme(v.text.toString()))
                v.clearFocus()
                getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(v.windowToken, 0)
                true
            } else {
                false
            }
        }
    }

    private fun askLocation(container: Container, origin: String, callback: GeolocationPermissions.Callback) {
        if (container.geo != "ask") {
            callback.invoke(origin, false, false)
            return
        }
        AlertDialog.Builder(this)
            .setMessage("$origin wants to know your location")
            .setPositiveButton("Allow") { _, _ -> grantLocation(origin, callback) }
            .setNegativeButton("Block") { _, _ -> callback.invoke(origin, false, false) }
            .setOnCancelListener { callback.invoke(origin, false, false) }
            .show()
    }

    private fun grantLocation(origin: String, callback: GeolocationPermissions.Callback) {
        val permissions = arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
        if (permissions.any { ContextCompat.checkSelfPermission(this, it) == PackageManager.PERMISSION_GRANTED }) {
            callback.invoke(origin, true, false)
        } else {
            geoRequest = origin to callback
            locationPermission.launch(permissions)
        }
    }

    private fun withScheme(input: String): String {
        val text = input.trim()
        return if (text.startsWith("http://") || text.startsWith("https://")) text else "https://$text"
    }

    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
}
