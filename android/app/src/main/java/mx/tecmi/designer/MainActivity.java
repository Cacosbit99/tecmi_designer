package mx.tecmi.designer;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String HOST = "appassets.androidplatform.net";
    private static final String AI_HOST = "aihorde.net";
    private static final int PICK_FILES = 100;
    private static final int SAVE_EXPORT = 101;
    private static final Pattern SAFE_PATH = Pattern.compile("[a-zA-Z0-9_./-]+");
    private static final Pattern PACK_PATH = Pattern.compile("android-packs/[a-z0-9-]+\\.json");
    private static final String[] BRIDGE_SCRIPTS = {
        "android-native.js", "android-data.js", "android-backup.js",
        "android-library.js", "android-jobs.js", "android-backend.js"
    };
    private static final String CSP =
        "default-src 'self'; base-uri 'none'; object-src 'none'; frame-src 'none'; frame-ancestors 'none'; "
        + "form-action 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
        + "connect-src 'self' https://aihorde.net data: blob:; img-src 'self' data: blob:; "
        + "media-src 'self' data: blob:; font-src 'self' data: blob:; worker-src 'self' blob:";

    private WebView webView;
    private NativeExports nativeExports;
    private ValueCallback<Uri[]> chooser;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(14, 17, 24));
        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(14, 17, 24));
        root.addView(webView, new FrameLayout.LayoutParams(-1, -1));
        installInsets(root);
        setContentView(root);
        root.requestApplyInsets();

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        // The system grants access to the specific content: URIs picked for file inputs.
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        webView.setWebViewClient(new LocalContent());
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                return chooseFiles(callback, params);
            }
        });

        nativeExports = new NativeExports(this);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(webView, "UnesAndroid", Collections.singleton(ORIGIN),
                (view, message, sourceOrigin, isMainFrame, reply) -> {
                    if (isMainFrame && local(sourceOrigin) && currentPageIsLocal()) {
                        nativeExports.receive(message.getData(), reply);
                    }
                });
        }
        webView.setDownloadListener((url, agent, disposition, mime, length) -> {
            if (!currentPageIsLocal() || !url.startsWith("blob:" + ORIGIN + "/")) return;
            String name = android.webkit.URLUtil.guessFileName(url, disposition, mime);
            webView.evaluateJavascript("window.UnesNativeFiles?.downloadUrl("
                + JSONObject.quote(url) + "," + JSONObject.quote(name) + ")", null);
        });

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::navigateBack);
        }
        webView.loadUrl(ORIGIN + "/");
    }

    private void installInsets(FrameLayout root) {
        if (Build.VERSION.SDK_INT < 30) return;
        getWindow().setDecorFitsSystemWindows(false);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            Insets system = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            Insets keyboard = insets.getInsets(WindowInsets.Type.ime());
            view.setPadding(system.left, system.top, system.right, Math.max(system.bottom, keyboard.bottom));
            return WindowInsets.CONSUMED;
        });
    }

    private static boolean local(Uri uri) {
        return secureHost(uri, HOST);
    }

    private static boolean secureHost(Uri uri, String allowed) {
        return "https".equals(uri.getScheme()) && allowed.equals(uri.getHost())
            && uri.getUserInfo() == null && (uri.getPort() == -1 || uri.getPort() == 443);
    }

    private boolean currentPageIsLocal() {
        String url = webView.getUrl();
        return url != null && local(Uri.parse(url));
    }

    private static String assetPath(String path) {
        if (path == null || path.equals("/")) return "web/index.html";
        String relative = path.startsWith("/") ? path.substring(1) : path;
        if (!SAFE_PATH.matcher(relative).matches()) return null;
        for (String part : relative.split("/")) {
            if (part.equals(".") || part.equals("..") || part.isEmpty()) return null;
        }
        if (relative.startsWith("api/")) return null;
        for (String script : BRIDGE_SCRIPTS) {
            if (script.equals(relative)) return relative;
        }
        if (relative.equals("android-packs/index.json")) return relative;
        if (PACK_PATH.matcher(relative).matches()) return "web/packs/" + relative.substring("android-packs/".length());
        if (relative.equals("assets/unes-desing-logo.png")) return "web/assets/legacy-institution-logo.png";
        return "web/" + relative;
    }

    private final class LocalContent extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            // The editor's privileged origin is always local. Resource requests to
            // AI Horde are handled separately below and cannot become a web page.
            return !local(request.getUrl());
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (!request.isForMainFrame() && (secureHost(uri, AI_HOST) || "data".equals(uri.getScheme()))) return null;
            if (!local(uri) || !request.getMethod().equals("GET")) return refused(403, "Forbidden");
            String path = assetPath(uri.getPath());
            if (path == null) return refused(404, "Not found");
            String extension = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
            String mime;
            switch (extension) {
                case "css": mime = "text/css"; break;
                case "html": mime = "text/html"; break;
                case "js": mime = "application/javascript"; break;
                case "json": mime = "application/json"; break;
                case "svg": mime = "image/svg+xml"; break;
                case "woff2": mime = "font/woff2"; break;
                default: mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
            }
            if (mime == null) mime = "application/octet-stream";
            Map<String, String> headers = new LinkedHashMap<>();
            headers.put("X-Content-Type-Options", "nosniff");
            headers.put("Referrer-Policy", "no-referrer");
            if ("text/html".equals(mime) || "image/svg+xml".equals(mime)) {
                headers.put("Content-Security-Policy", CSP);
            }
            String encoding = mime.startsWith("text/") || mime.equals("application/json")
                || mime.equals("application/javascript") || mime.equals("image/svg+xml") ? "UTF-8" : null;
            try {
                return new WebResourceResponse(mime, encoding, 200, "OK", headers, getAssets().open(path));
            } catch (IOException error) {
                return refused(404, "Not found");
            }
        }
    }

    private static WebResourceResponse refused(int status, String reason) {
        return new WebResourceResponse("text/plain", "UTF-8", status, reason,
            Collections.emptyMap(), new ByteArrayInputStream(reason.getBytes(StandardCharsets.UTF_8)));
    }

    private boolean chooseFiles(ValueCallback<Uri[]> callback, WebChromeClient.FileChooserParams params) {
        if (chooser != null) chooser.onReceiveValue(null);
        if (!currentPageIsLocal() || params.getMode() == WebChromeClient.FileChooserParams.MODE_SAVE) {
            chooser = null;
            callback.onReceiveValue(null);
            return true;
        }
        chooser = callback;
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
        Set<String> mimeTypes = new LinkedHashSet<>();
        boolean unknownExtension = false;
        for (String group : params.getAcceptTypes()) {
            for (String entry : group.split(",")) {
                String type = entry.trim().toLowerCase(Locale.ROOT);
                if (type.startsWith(".")) {
                    type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(type.substring(1));
                    if (type == null) unknownExtension = true;
                }
                if (type != null && type.contains("/")) mimeTypes.add(type);
            }
        }
        if (unknownExtension || mimeTypes.isEmpty() || mimeTypes.contains("*/*")) {
            intent.setType("*/*");
        } else if (mimeTypes.size() == 1) {
            intent.setType(mimeTypes.iterator().next());
        } else {
            intent.setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, mimeTypes.toArray(new String[0]));
        }
        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,
            params.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE);
        try {
            startActivityForResult(intent, PICK_FILES);
        } catch (ActivityNotFoundException error) {
            chooser = null;
            callback.onReceiveValue(null);
            Toast.makeText(this, "No hay un selector de archivos disponible.", Toast.LENGTH_LONG).show();
        }
        return true;
    }

    void chooseExport(String title, String mime) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, title);
        startActivityForResult(intent, SAVE_EXPORT);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent result) {
        super.onActivityResult(requestCode, resultCode, result);
        if (requestCode == SAVE_EXPORT) {
            nativeExports.saveResult(resultCode == RESULT_OK && result != null ? result.getData() : null);
            return;
        }
        if (requestCode != PICK_FILES || chooser == null) return;
        ArrayList<Uri> selected = new ArrayList<>();
        if (resultCode == RESULT_OK && result != null) {
            ClipData clip = result.getClipData();
            if (clip != null) {
                for (int i = 0; i < Math.min(clip.getItemCount(), 100); i++) {
                    Uri uri = clip.getItemAt(i).getUri();
                    if (uri != null && "content".equals(uri.getScheme())) selected.add(uri);
                }
            } else if (result.getData() != null && "content".equals(result.getData().getScheme())) {
                selected.add(result.getData());
            }
        }
        ValueCallback<Uri[]> callback = chooser;
        chooser = null;
        callback.onReceiveValue(selected.isEmpty() ? null : selected.toArray(new Uri[0]));
    }

    private void navigateBack() {
        webView.evaluateJavascript("Boolean(window.UnesNativeFiles?.back())", result -> {
            if (!"true".equals(result)) moveTaskToBack(true);
        });
    }

    @Override
    @SuppressLint("GestureBackNavigation") // Android 13+ takes the OnBackInvokedCallback registered in onCreate.
    public void onBackPressed() {
        if (Build.VERSION.SDK_INT < 33) navigateBack();
    }

    @Override
    protected void onDestroy() {
        if (chooser != null) chooser.onReceiveValue(null);
        nativeExports.close();
        webView.destroy();
        super.onDestroy();
    }
}
