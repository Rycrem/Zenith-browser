package io.github.rycrem.zenith;

import android.annotation.SuppressLint;
import android.app.role.RoleManager;
import android.app.DownloadManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import android.content.ActivityNotFoundException;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.RectF;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.net.VpnService;
import android.net.http.SslCertificate;
import android.net.http.SslError;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.UUID;
import android.util.Base64;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.SslErrorHandler;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.app.Activity;
import android.os.Message;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.webkit.WebSettingsCompat;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.provider.OpenableColumns;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ConcurrentHashMap;
import android.webkit.HttpAuthHandler;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import androidx.core.content.pm.ShortcutInfoCompat;
import androidx.core.content.pm.ShortcutManagerCompat;
import androidx.core.graphics.drawable.IconCompat;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.ProfileStore;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.wireguard.android.backend.GoBackend;
import com.wireguard.android.backend.Tunnel;
import com.wireguard.config.Config;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.io.ByteArrayOutputStream;
import java.security.MessageDigest;
import java.security.cert.X509Certificate;
import java.text.DateFormat;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

// Les pages des onglets : une WebView Android par onglet, posée sous l'interface (la WebView de
// Capacitor, transparente). L'interface dit où sont ses boutons (setHitRects) : un toucher ailleurs
// va à la page. Les pages se placent là où l'interface le demande (layout), en pixels CSS.
@CapacitorPlugin(name = "ZenithTabs")
public class TabsPlugin extends Plugin {

    private static final String PRIVATE_PROFILE = "prive";

    private FrameLayout pages;
    private final Map<Integer, WebView> tabs = new HashMap<>();
    private final Map<Integer, Boolean> privateTabs = new HashMap<>();
    private final List<RectF> hitRects = new ArrayList<>();
    // Authentification HTTP en attente de la réponse de l'interface (nom d'utilisateur, mot de passe).
    private final Map<Integer, HttpAuthHandler> authPending = new HashMap<>();
    private int authNext = 1;
    private boolean hitAll = true;
    private boolean routing = false;
    // Tirer la page vers le bas depuis son haut : l'interface montre un rond ↻ et recharge au-delà du seuil.
    private WebView pullView;
    private int pullId;
    private float pullStartY;
    private boolean pullTop; // la page était en haut au début du geste et y est restée
    private boolean pullOver; // la page a buté contre son haut pendant ce geste (pas un défilement interne)
    private int pullSent = 0;
    private int keyboard = 0;
    // Vidéo en plein écran (YouTube…) : la vue que la page donne, posée sur toute la fenêtre.
    private View fullView;
    private WebChromeClient.CustomViewCallback fullCallback;
    private int fullOrientation;
    // Champ « fichier » d'une page (<input type="file">) : le choix de l'utilisateur part à la page par ce rappel.
    private ValueCallback<Uri[]> fileCallback;
    private Uri photoUri;
    private ActivityResultLauncher<Intent> fileLauncher;
    // Fenêtres ouvertes par les pages (connexion Google…) : des onglets numérotés à part, loin de ceux de l'interface.
    private int popupNext = 1000000;

    private void exitFullscreen() {
        if (fullView == null) return;
        ((ViewGroup) getActivity().getWindow().getDecorView()).removeView(fullView);
        fullView = null;
        getActivity().setRequestedOrientation(fullOrientation);
        if (fullCallback != null) fullCallback.onCustomViewHidden();
        fullCallback = null;
    }

    @SuppressLint("ClickableViewAccessibility")
    @Override
    public void load() {
        WebView ui = getBridge().getWebView();
        ui.setBackgroundColor(Color.TRANSPARENT);
        pages = new FrameLayout(getContext());
        pages.setBackgroundColor(Color.parseColor("#0E1116"));
        ViewGroup parent = (ViewGroup) ui.getParent();
        parent.addView(pages, parent.indexOfChild(ui), new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        // Les pages suivent la place réelle de l'interface (marges des barres du système, clavier).
        ui.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> syncPages());
        syncPages();

        // Clavier : en plein écran, Android ne réduit pas l'interface ; on lui dit de combien
        // le clavier la recouvre (pixels de l'écran) pour qu'elle remonte la barre de recherche.
        // Écouté sur la fenêtre entière (decorView), qui reçoit toujours les marges ; elle les traite ensuite normalement.
        ViewCompat.setOnApplyWindowInsetsListener(getActivity().getWindow().getDecorView(), (v, insets) -> {
            int ime = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            int[] at = new int[2];
            ui.getLocationInWindow(at);
            int covered = Math.max(0, at[1] + ui.getHeight() - (ui.getRootView().getHeight() - ime));
            if (covered != keyboard) {
                keyboard = covered;
                JSObject o = new JSObject();
                o.put("height", covered);
                notifyListeners("keyboard", o);
            }
            return ViewCompat.onApplyWindowInsets(v, insets);
        });

        ui.setOnTouchListener((v, e) -> {
            float x = e.getX() - ui.getPaddingLeft();
            float y = e.getY() - ui.getPaddingTop();
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN) routing = !hitAll && !isOnUi(x, y);
            if (!routing) return false;
            trackPull(e, x, y);
            MotionEvent copy = MotionEvent.obtain(e);
            copy.offsetLocation(-ui.getPaddingLeft(), -ui.getPaddingTop());
            pages.dispatchTouchEvent(copy);
            copy.recycle();
            if (e.getActionMasked() == MotionEvent.ACTION_UP || e.getActionMasked() == MotionEvent.ACTION_CANCEL) routing = false;
            return true;
        });

        watchDownloads();
        fileLauncher = getActivity().registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), this::fileChosen);

        // Retour arrière : l'interface décide (fermer un panneau, page précédente, quitter).
        getActivity().getOnBackPressedDispatcher().addCallback(getActivity(), new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (fullView != null) exitFullscreen();
                else notifyListeners("back", new JSObject());
            }
        });
    }

    private void trackPull(MotionEvent e, float x, float y) {
        float density = getActivity().getResources().getDisplayMetrics().density;
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                pullView = null;
                pullOver = false;
                pullSent = 0;
                for (Map.Entry<Integer, WebView> t : tabs.entrySet()) {
                    WebView w = t.getValue();
                    if (w.getVisibility() == View.VISIBLE && x >= w.getLeft() && x < w.getRight() && y >= w.getTop() && y < w.getBottom()) {
                        pullView = w;
                        pullId = t.getKey();
                    }
                }
                pullStartY = y;
                pullTop = pullView != null && pullView.getScrollY() == 0;
                break;
            case MotionEvent.ACTION_MOVE:
                if (pullView == null || !pullTop) break;
                if (pullView.getScrollY() > 0 || e.getPointerCount() > 1) {
                    pullTop = false;
                    sendPull(0, false);
                    break;
                }
                if (pullOver) sendPull(Math.max(0, Math.round((y - pullStartY) / density)), false);
                break;
            case MotionEvent.ACTION_UP:
                if (pullView != null && pullTop && pullOver) sendPull(Math.max(0, Math.round((y - pullStartY) / density)), true);
                else if (pullSent > 0) sendPull(0, false);
                pullView = null;
                break;
            case MotionEvent.ACTION_CANCEL:
                if (pullSent > 0) sendPull(0, false);
                pullView = null;
                break;
            default:
                break;
        }
    }

    // distance en pixels CSS ; release : le doigt est levé (l'interface recharge si le seuil est passé).
    private void sendPull(int distance, boolean release) {
        if (!release && distance == pullSent) return;
        pullSent = distance;
        JSObject o = new JSObject();
        o.put("id", pullId);
        o.put("distance", distance);
        o.put("release", release);
        notifyListeners("pull", o);
    }

    private void syncPages() {
        WebView ui = getBridge().getWebView();
        ViewGroup.LayoutParams lp = pages.getLayoutParams();
        int w = ui.getWidth() - ui.getPaddingLeft() - ui.getPaddingRight();
        int h = ui.getHeight() - ui.getPaddingTop() - ui.getPaddingBottom();
        if (w <= 0 || h <= 0) return;
        if (lp.width != w || lp.height != h) {
            lp.width = w;
            lp.height = h;
            pages.setLayoutParams(lp);
        }
        pages.setX(ui.getX() + ui.getPaddingLeft());
        pages.setY(ui.getY() + ui.getPaddingTop());
    }

    // Pixels CSS de l'interface → pixels de l'écran : le rapport donné par l'interface
    // (devicePixelRatio), lu à chaque fois. En dépliant le Fold, la densité change sans relancer l'activité.
    private float density(PluginCall call) {
        Float r = call.getFloat("ratio");
        return r != null && r > 0 ? r : getActivity().getResources().getDisplayMetrics().density;
    }

    private boolean isOnUi(float x, float y) {
        for (RectF r : hitRects) if (r.contains(x, y)) return true;
        return false;
    }

    private JSObject pageInfo(int id, WebView w) {
        JSObject o = new JSObject();
        o.put("id", id);
        o.put("url", pdfSource(w.getUrl()));
        o.put("title", w.getTitle());
        o.put("canBack", w.canGoBack());
        o.put("canForward", w.canGoForward());
        o.put("progress", w.getProgress());
        return o;
    }

    private void emitPage(int id, WebView w, boolean loading) {
        JSObject o = pageInfo(id, w);
        o.put("loading", loading);
        notifyListeners("page", o);
    }

    // Agent d'un Chrome mobile : sans « ; wv » ni « Version/4.0 », que Google refuse pour se connecter (page blanche ou erreur).
    private static String mobileAgent(String ua) {
        return ua.replace("; wv)", ")").replaceAll(" Version/[\\d.]+", "");
    }

    private static String desktopAgent(String ua) {
        return ua.replaceAll("\\(Linux; Android [^)]*\\)", "(X11; Linux x86_64)").replace(" Mobile", "");
    }

    @SuppressLint("SetJavaScriptEnabled")
    private WebView makeView(int id, boolean priv) {
        WebView w = new WebView(getContext()) {
            @Override
            protected void onOverScrolled(int scrollX, int scrollY, boolean clampedX, boolean clampedY) {
                super.onOverScrolled(scrollX, scrollY, clampedX, clampedY);
                if (clampedY && scrollY == 0 && this == pullView) pullOver = true;
            }
        };
        if (priv && WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) {
            // Profil à part : cookies, cache et stockage séparés, effacés quand le dernier onglet privé se ferme.
            ProfileStore.getInstance().getOrCreateProfile(PRIVATE_PROFILE);
            WebViewCompat.setProfile(w, PRIVATE_PROFILE);
        }
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setAllowFileAccess(false);
        if (priv) s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setUserAgentString(mobileAgent(WebSettings.getDefaultUserAgent(getContext())));
        // window.open (connexion Google, Apple…) : une vraie fenêtre, gardée liée à la page qui l'a ouverte.
        s.setSupportMultipleWindows(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        // En-tête X-Requested-With (nom de l'appli) : il trahit une WebView auprès des pages de connexion.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST)) {
            WebSettingsCompat.setRequestedWithHeaderOriginAllowList(s, java.util.Collections.emptySet());
        }
        w.setBackgroundColor(Color.WHITE);
        w.setVisibility(View.GONE);

        w.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                // Bouton ↓ du lecteur de PDF : téléchargement du PDF d'origine.
                if (PDF_HOST.equals(u.getHost())) {
                    String[] src = u.getPath() != null && u.getPath().startsWith("/pdf/data/") ? pdfSources.get(u.getLastPathSegment()) : null;
                    if (src != null && "1".equals(u.getQueryParameter("dl"))) download(id, priv, src[0], src[2], "application/pdf", URLUtil.guessFileName(src[0], null, "application/pdf"));
                    return src != null;
                }
                String scheme = u.getScheme();
                if ("http".equals(scheme) || "https".equals(scheme)) return false;
                // intent:, mailto:, tel:, market:… : l'appli qui sait les ouvrir.
                try {
                    Intent i = "intent".equals(scheme) ? Intent.parseUri(req.getUrl().toString(), Intent.URI_INTENT_SCHEME) : new Intent(Intent.ACTION_VIEW, req.getUrl());
                    i.addCategory(Intent.CATEGORY_BROWSABLE);
                    i.setComponent(null);
                    getActivity().startActivity(i);
                } catch (Exception ignored) {
                    // aucune appli : on ne fait rien
                }
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                return PDF_HOST.equals(req.getUrl().getHost()) ? pdfResponse(req.getUrl()) : null;
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                emitPage(id, view, true);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                emitPage(id, view, false);
            }

            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                emitPage(id, view, view.getProgress() < 100);
            }

            @Override
            public void onReceivedHttpAuthRequest(WebView view, HttpAuthHandler handler, String host, String realm) {
                // Site protégé (Basic, Digest… comme Elasticsearch) : l'interface demande les identifiants.
                int key = authNext++;
                authPending.put(key, handler);
                JSObject o = new JSObject();
                o.put("id", id);
                o.put("key", key);
                o.put("host", host);
                o.put("realm", realm);
                o.put("url", view.getUrl());
                notifyListeners("httpAuth", o);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                // Page qui ne charge pas (site introuvable, hors ligne…) : l'interface affiche l'explication.
                if (!req.isForMainFrame()) return;
                JSObject o = new JSObject();
                o.put("id", id);
                o.put("url", req.getUrl().toString());
                o.put("code", err.getErrorCode());
                o.put("description", String.valueOf(err.getDescription()));
                notifyListeners("netError", o);
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                // Certificat refusé : on ne passe pas outre, l'interface affiche l'erreur.
                handler.cancel();
                JSObject o = new JSObject();
                o.put("id", id);
                o.put("url", error.getUrl());
                o.put("error", error.getPrimaryError());
                o.put("certificate", certInfo(error.getCertificate(), false));
                notifyListeners("sslError", o);
            }
        });

        w.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onShowCustomView(View view, WebChromeClient.CustomViewCallback callback) {
                if (fullView != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                fullView = view;
                fullCallback = callback;
                fullOrientation = getActivity().getRequestedOrientation();
                view.setBackgroundColor(Color.BLACK);
                ((ViewGroup) getActivity().getWindow().getDecorView()).addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                // En paysage, comme dans Chrome ; le capteur choisit le bon sens.
                getActivity().setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
            }

            @Override
            public void onHideCustomView() {
                exitFullscreen();
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                if (!chooseFile(params)) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }

            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                // Comme Chrome : pas de fenêtre ouverte sans un toucher (publicités).
                if (!isUserGesture) return false;
                int popup = popupNext++;
                WebView pw = makeView(popup, priv);
                pw.getSettings().setUserAgentString(view.getSettings().getUserAgentString());
                tabs.put(popup, pw);
                privateTabs.put(popup, priv);
                pages.addView(pw, new FrameLayout.LayoutParams(0, 0));
                ((WebView.WebViewTransport) resultMsg.obj).setWebView(pw);
                resultMsg.sendToTarget();
                JSObject o = new JSObject();
                o.put("id", popup);
                o.put("opener", id);
                notifyListeners("popup", o);
                return true;
            }

            @Override
            public void onCloseWindow(WebView window) {
                // window.close() de la page (fin de la connexion) : l'interface ferme l'onglet.
                JSObject o = new JSObject();
                o.put("id", id);
                notifyListeners("closeWindow", o);
            }

            @Override
            public void onReceivedTitle(WebView view, String title) {
                emitPage(id, view, view.getProgress() < 100);
            }

            @Override
            public void onProgressChanged(WebView view, int p) {
                JSObject o = new JSObject();
                o.put("id", id);
                o.put("progress", p);
                notifyListeners("progress", o);
            }

            @Override
            public void onReceivedIcon(WebView view, Bitmap icon) {
                Bitmap small = Bitmap.createScaledBitmap(icon, 32, 32, true);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                small.compress(Bitmap.CompressFormat.PNG, 100, out);
                JSObject o = new JSObject();
                o.put("id", id);
                o.put("icon", "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
                notifyListeners("icon", o);
            }
        });

        w.setFindListener((active, count, done) -> {
            JSObject o = new JSObject();
            o.put("id", id);
            o.put("active", count == 0 ? 0 : active + 1);
            o.put("count", count);
            o.put("done", done);
            notifyListeners("find", o);
        });

        // Appui prolongé sur une image : l'interface propose de l'enregistrer ou de la copier.
        w.setOnLongClickListener((v) -> {
            WebView.HitTestResult r = w.getHitTestResult();
            int type = r.getType();
            if ((type != WebView.HitTestResult.IMAGE_TYPE && type != WebView.HitTestResult.SRC_IMAGE_ANCHOR_TYPE) || r.getExtra() == null) return false;
            JSObject o = new JSObject();
            o.put("id", id);
            o.put("src", r.getExtra());
            notifyListeners("image", o);
            return true;
        });

        w.addJavascriptInterface(new BlobBridge(id), "ZenithDl");
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(w, NAME_SPY, java.util.Collections.singleton("*"));
        }
        w.setDownloadListener((url, agent, disposition, mime, length) -> {
            String name = URLUtil.guessFileName(url, disposition, mime);
            // blob: (MEGA…) et data: : DownloadManager ne sait pas, Zenith écrit le fichier lui-même.
            if (url.startsWith("blob:")) {
                String token = UUID.randomUUID().toString();
                blobMime.put(token, mime == null ? "application/octet-stream" : mime);
                w.evaluateJavascript(blobScript(url, token, name), null);
                return;
            }
            if (url.startsWith("data:")) {
                saveData(id, url, name);
                return;
            }
            // PDF affiché par la page (pas « à télécharger ») : le lecteur de Zenith, dans l'onglet.
            boolean pdf = "application/pdf".equalsIgnoreCase(mime) || name.toLowerCase(Locale.ROOT).endsWith(".pdf");
            boolean attachment = disposition != null && disposition.trim().toLowerCase(Locale.ROOT).startsWith("attachment");
            if (pdf && !attachment && (url.startsWith("http:") || url.startsWith("https:"))) {
                openPdf(w, priv, url, agent, name);
                return;
            }
            download(id, priv, url, agent, mime, name);
        });
        return w;
    }

    // Le sélecteur d'Android : fichiers, galerie, et l'appareil photo quand la page veut une image ou une vidéo.
    private boolean chooseFile(WebChromeClient.FileChooserParams params) {
        String[] types = params.getAcceptTypes();
        boolean any = types == null || types.length == 0;
        boolean image = any, video = any;
        if (!any) {
            for (String t : types) {
                String m = t.trim().toLowerCase(Locale.ROOT);
                if (m.isEmpty() || m.equals("*/*")) image = video = true;
                else if (m.startsWith("image/") || m.matches("\\.(jpe?g|png|gif|webp|heic)")) image = true;
                else if (m.startsWith("video/") || m.matches("\\.(mp4|webm|mov|3gp)")) video = true;
            }
        }
        List<Intent> camera = new ArrayList<>();
        photoUri = null;
        if (image) {
            try {
                File dir = new File(getContext().getCacheDir(), "camera");
                dir.mkdirs();
                File f = File.createTempFile("photo-", ".jpg", dir);
                photoUri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
                Intent shot = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                shot.putExtra(MediaStore.EXTRA_OUTPUT, photoUri);
                // Le droit d'écrire la photo suit l'intent même passé par le sélecteur.
                shot.setClipData(ClipData.newRawUri("", photoUri));
                shot.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                camera.add(shot);
            } catch (Exception ignored) {
                photoUri = null;
            }
        }
        if (video) camera.add(new Intent(MediaStore.ACTION_VIDEO_CAPTURE));
        Intent launch;
        if (params.isCaptureEnabled() && camera.size() == 1) {
            // capture="environment" : directement l'appareil photo.
            launch = camera.get(0);
        } else {
            Intent pick = params.createIntent();
            if (params.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            launch = Intent.createChooser(pick, params.getTitle());
            launch.putExtra(Intent.EXTRA_INITIAL_INTENTS, camera.toArray(new Intent[0]));
        }
        try {
            fileLauncher.launch(launch);
            return true;
        } catch (ActivityNotFoundException e) {
            return false;
        }
    }

    private void fileChosen(ActivityResult result) {
        if (fileCallback == null) return;
        Uri[] chosen = null;
        Intent data = result.getData();
        ClipData clip = data == null ? null : data.getClipData();
        if (result.getResultCode() == Activity.RESULT_OK) {
            if (data != null && data.getData() != null) {
                chosen = new Uri[] { data.getData() };
            } else if (clip != null && clip.getItemCount() > 0 && !clip.getItemAt(0).getUri().equals(photoUri)) {
                // Plusieurs fichiers (multiple) : Android les met dans ClipData.
                chosen = new Uri[clip.getItemCount()];
                for (int i = 0; i < clip.getItemCount(); i++) chosen[i] = clip.getItemAt(i).getUri();
            } else if (photoUri != null) {
                // Photo prise : l'appareil photo l'a écrite là où on le lui a demandé.
                chosen = new Uri[] { photoUri };
            }
        }
        fileCallback.onReceiveValue(chosen);
        fileCallback = null;
        photoUri = null;
    }

    private void download(int id, boolean priv, String url, String agent, String mime, String name) {
        try {
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            r.setMimeType(mime);
            String cookies = CookieManager.getInstance().getCookie(url);
            if (cookies != null && !priv) r.addRequestHeader("cookie", cookies);
            r.addRequestHeader("User-Agent", agent);
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE);
            r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
            DownloadManager dm = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
            JSObject o = new JSObject();
            o.put("id", id);
            o.put("url", url);
            o.put("file", name);
            long dmId = dm.enqueue(r);
            ourDownloads.put(dmId, name);
            o.put("dm", dmId);
            askNotifications();
            notifyListeners("download", o);
        } catch (Exception e) {
            JSObject o = new JSObject();
            o.put("id", id);
            o.put("url", url);
            o.put("error", e.getMessage());
            notifyListeners("download", o);
        }
    }

    // ---------- Lecteur de PDF ----------
    // La WebView d'Android n'affiche pas les PDF : pdf.js (www/pdf, copié par build.js) les dessine.
    // Il est servi aux onglets sous https://appassets.androidplatform.net/pdf/, et le PDF sous /pdf/data/<jeton> :
    // Zenith le télécharge lui-même (cookies du site, sauf en privé) ou lit le fichier (content:).
    // Seuls les jetons créés ici sont servis ; l'interface voit l'adresse d'origine du PDF.
    static final String PDF_HOST = "appassets.androidplatform.net";
    static final String PDF_VIEWER = "https://" + PDF_HOST + "/pdf/viewer.html";
    // jeton → { adresse d'origine, page d'où il vient, agent, "1" si privé }
    private final Map<String, String[]> pdfSources = new ConcurrentHashMap<>();

    private void openPdf(WebView w, boolean priv, String source, String agent, String name) {
        String token = UUID.randomUUID().toString();
        pdfSources.put(token, new String[] { source, w.getUrl(), agent, priv ? "1" : "" });
        boolean fr = "fr".equals(Locale.getDefault().getLanguage());
        w.loadUrl(PDF_VIEWER + "?t=" + token + "&lang=" + (fr ? "fr" : "en") + "&name=" + Uri.encode(name) + (source.startsWith("content:") ? "" : "&dl=1"));
    }

    private String pdfSource(String url) {
        if (url == null || !url.startsWith(PDF_VIEWER + "?")) return url;
        String[] src = pdfSources.get(String.valueOf(Uri.parse(url).getQueryParameter("t")));
        return src == null ? url : src[0];
    }

    // Une adresse content: (PDF téléchargé) s'ouvre dans le lecteur ; le reste, normalement.
    private void load(WebView w, boolean priv, String url) {
        if (url == null || !url.startsWith("content:")) {
            w.loadUrl(url == null ? "about:blank" : url);
            return;
        }
        String name = "document.pdf";
        try (android.database.Cursor c = getContext().getContentResolver().query(Uri.parse(url), new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) name = c.getString(0);
        } catch (Exception ignored) {
            // nom par défaut
        }
        openPdf(w, priv, url, w.getSettings().getUserAgentString(), name);
    }

    private static WebResourceResponse httpResponse(int code, String reason, String mime, InputStream body) {
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        return new WebResourceResponse(mime, null, code, reason, headers, body == null ? new ByteArrayInputStream(new byte[0]) : body);
    }

    // Appelé hors du fil principal (shouldInterceptRequest).
    private WebResourceResponse pdfResponse(Uri u) {
        String path = u.getPath() == null ? "" : u.getPath();
        if (path.startsWith("/pdf/data/")) {
            String[] src = pdfSources.get(String.valueOf(u.getLastPathSegment()));
            if (src == null) return httpResponse(404, "Not Found", "text/plain", null);
            try {
                if (src[0].startsWith("content:")) return httpResponse(200, "OK", "application/pdf", getContext().getContentResolver().openInputStream(Uri.parse(src[0])));
                HttpURLConnection c = (HttpURLConnection) new URL(src[0]).openConnection();
                c.setInstanceFollowRedirects(true);
                if (src[2] != null) c.setRequestProperty("User-Agent", src[2]);
                if (src[1] != null && src[1].startsWith("http")) c.setRequestProperty("Referer", src[1]);
                String cookies = src[3].isEmpty() ? CookieManager.getInstance().getCookie(src[0]) : null;
                if (cookies != null) c.setRequestProperty("Cookie", cookies);
                int code = c.getResponseCode();
                if (code >= 400) return httpResponse(code, "Error", "text/plain", null);
                return httpResponse(200, "OK", "application/pdf", c.getInputStream());
            } catch (Exception e) {
                return httpResponse(502, "Bad Gateway", "text/plain", null);
            }
        }
        if (!path.startsWith("/pdf/") || path.contains("..")) return httpResponse(404, "Not Found", "text/plain", null);
        String file = path.substring("/pdf/".length());
        String ext = file.substring(file.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        String mime = "js".equals(ext) ? "text/javascript" : "html".equals(ext) ? "text/html" : "css".equals(ext) ? "text/css"
            : "svg".equals(ext) ? "image/svg+xml" : "wasm".equals(ext) ? "application/wasm" : "application/octet-stream";
        try {
            return httpResponse(200, "OK", mime, getContext().getAssets().open("public/pdf/" + file));
        } catch (Exception e) {
            return httpResponse(404, "Not Found", "text/plain", null);
        }
    }

    // Fin de téléchargement : notification Android ; un appui ouvre la page des téléchargements de Zenith.
    static final String OPEN_DOWNLOADS = "io.github.rycrem.zenith.DOWNLOADS";
    private final Map<Long, String> ourDownloads = new HashMap<>();
    private int notifId = 1000;

    private void askNotifications() {
        if (android.os.Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(getContext(), android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(getActivity(), new String[] { android.Manifest.permission.POST_NOTIFICATIONS }, 7302);
        }
    }

    private void notifyDone(String name) {
        Context ctx = getContext();
        boolean fr = "fr".equals(Locale.getDefault().getLanguage());
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.createNotificationChannel(new NotificationChannel("downloads", fr ? "Téléchargements" : "Downloads", NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(ctx, MainActivity.class).setAction(OPEN_DOWNLOADS).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, "downloads")
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setContentTitle(fr ? "Téléchargement terminé" : "Download complete")
            .setContentText(name)
            .setContentIntent(pi)
            .setAutoCancel(true);
        try {
            NotificationManagerCompat.from(ctx).notify(notifId++, b.build());
        } catch (SecurityException ignored) {
            // notifications refusées : la page des téléchargements suffit
        }
    }

    // Les téléchargements de DownloadManager lancés par Zenith : fin, réussie ou non.
    private void watchDownloads() {
        BroadcastReceiver done = new BroadcastReceiver() {
            @Override
            public void onReceive(Context ctx, Intent intent) {
                long dmId = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
                String name = ourDownloads.remove(dmId);
                if (name == null) return;
                boolean ok = false;
                try (android.database.Cursor c = ((DownloadManager) ctx.getSystemService(Context.DOWNLOAD_SERVICE)).query(new DownloadManager.Query().setFilterById(dmId))) {
                    ok = c.moveToFirst() && c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)) == DownloadManager.STATUS_SUCCESSFUL;
                }
                JSObject o = new JSObject();
                o.put("dm", dmId);
                o.put("file", name);
                if (ok) {
                    o.put("done", true);
                    notifyDone(name);
                } else o.put("error", "échec");
                notifyListeners("download", o);
            }
        };
        ContextCompat.registerReceiver(getContext(), done, new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE), ContextCompat.RECEIVER_EXPORTED);
    }

    // Nom donné par la page à un lien de téléchargement (<a download="…">), même cliqué par script.
    private static final String NAME_SPY = "if(!window.__zdl){window.__zdl={};const c=HTMLAnchorElement.prototype.click;"
        + "HTMLAnchorElement.prototype.click=function(){if(this.download&&this.href)window.__zdl[this.href]=this.download;return c.apply(this,arguments)};"
        + "document.addEventListener('click',e=>{const a=e.target&&e.target.closest&&e.target.closest('a[download]');if(a)window.__zdl[a.href]=a.download},true)}";

    // Lit le blob dans la page (seule à y avoir accès) et l'envoie par morceaux de 512 Ko.
    private static String blobScript(String url, String token, String fallback) {
        String u = JSONObject.quote(url);
        String t = JSONObject.quote(token);
        return "(async()=>{try{const b=await(await fetch(" + u + ")).blob();"
            + "ZenithDl.begin(" + t + ",(window.__zdl&&window.__zdl[" + u + "])||" + JSONObject.quote(fallback) + ",b.type||'');"
            + "const S=524288;for(let i=0;i<b.size;i+=S){const a=new Uint8Array(await b.slice(i,i+S).arrayBuffer());let s='';"
            + "for(let j=0;j<a.length;j+=8192)s+=String.fromCharCode.apply(null,a.subarray(j,j+8192));ZenithDl.chunk(" + t + ",btoa(s));}"
            + "ZenithDl.end(" + t + ");}catch(e){ZenithDl.fail(" + t + ",String(e))}})()";
    }

    private final Map<String, String> blobMime = new HashMap<>();
    private final Map<String, OutputStream> sinks = new HashMap<>();
    private final Map<String, Uri> sinkUris = new HashMap<>();
    private final Map<String, String> sinkNames = new HashMap<>();

    // Fichier dans Téléchargements : MediaStore (Android 10+), sinon le dossier public.
    private Uri openSink(String token, String name, String mime) throws Exception {
        ContentResolver cr = getContext().getContentResolver();
        Uri uri;
        OutputStream out;
        if (android.os.Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Downloads.DISPLAY_NAME, name);
            v.put(MediaStore.Downloads.MIME_TYPE, mime);
            v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            v.put(MediaStore.Downloads.IS_PENDING, 1);
            uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            out = cr.openOutputStream(uri);
        } else {
            File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            File f = new File(dir, name);
            for (int i = 1; f.exists(); i++) f = new File(dir, i + "-" + name);
            out = new FileOutputStream(f);
            uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
        }
        sinks.put(token, out);
        sinkUris.put(token, uri);
        sinkNames.put(token, name);
        return uri;
    }

    private void closeSink(String token, int tabId, String mime, String error) {
        OutputStream out = sinks.remove(token);
        Uri uri = sinkUris.remove(token);
        String name = sinkNames.remove(token);
        JSObject o = new JSObject();
        o.put("id", tabId);
        o.put("file", name);
        try {
            if (out != null) out.close();
            if (uri != null && android.os.Build.VERSION.SDK_INT >= 29) {
                ContentResolver cr = getContext().getContentResolver();
                if (error != null) cr.delete(uri, null, null);
                else {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.IS_PENDING, 0);
                    cr.update(uri, v, null, null);
                }
            }
        } catch (Exception e) {
            if (error == null) error = e.toString();
        }
        if (error != null) o.put("error", error);
        else {
            o.put("uri", String.valueOf(uri));
            o.put("mime", mime);
            o.put("done", true);
            notifyDone(name);
        }
        notifyListeners("download", o);
    }

    private void saveData(int tabId, String url, String name) {
        String token = UUID.randomUUID().toString();
        int comma = url.indexOf(',');
        String head = comma > 5 ? url.substring(5, comma) : "";
        String mime = head.split(";")[0].isEmpty() ? "application/octet-stream" : head.split(";")[0];
        try {
            byte[] bytes = head.endsWith(";base64") ? Base64.decode(url.substring(comma + 1), Base64.DEFAULT) : Uri.decode(url.substring(comma + 1)).getBytes(StandardCharsets.UTF_8);
            openSink(token, name, mime);
            sinks.get(token).write(bytes);
            closeSink(token, tabId, mime, null);
        } catch (Exception e) {
            closeSink(token, tabId, mime, e.toString());
        }
    }

    // Image d'une page (appui prolongé) : save l'enregistre dans Téléchargements, copy la met dans le presse-papiers.
    @PluginMethod
    public void image(PluginCall call) {
        String src = call.getString("src", "");
        boolean copy = "copy".equals(call.getString("action"));
        getBridge().executeOnMainThread(() -> {
            WebView w = tab(call);
            if (w == null) return;
            int id = call.getInt("id");
            boolean priv = Boolean.TRUE.equals(privateTabs.get(id));
            String agent = w.getSettings().getUserAgentString();
            String name = URLUtil.guessFileName(src, null, null);
            if (!copy) {
                if (src.startsWith("blob:")) {
                    String token = UUID.randomUUID().toString();
                    blobMime.put(token, "image/*");
                    w.evaluateJavascript(blobScript(src, token, name), null);
                } else if (src.startsWith("data:")) saveData(id, src, name);
                else download(id, priv, src, agent, null, name);
                call.resolve();
                return;
            }
            String cookies = priv || src.startsWith("data:") ? null : CookieManager.getInstance().getCookie(src);
            new Thread(() -> {
                try {
                    byte[] bytes;
                    String mime;
                    if (src.startsWith("data:")) {
                        int comma = src.indexOf(',');
                        mime = src.substring(5, comma).split(";")[0];
                        bytes = src.substring(0, comma).endsWith(";base64") ? Base64.decode(src.substring(comma + 1), Base64.DEFAULT) : Uri.decode(src.substring(comma + 1)).getBytes(StandardCharsets.UTF_8);
                    } else if (src.startsWith("http:") || src.startsWith("https:")) {
                        HttpURLConnection c = (HttpURLConnection) new URL(src).openConnection();
                        c.setRequestProperty("User-Agent", agent);
                        if (cookies != null) c.setRequestProperty("Cookie", cookies);
                        mime = c.getContentType() == null ? "" : c.getContentType().split(";")[0].trim();
                        try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                            byte[] buf = new byte[16384];
                            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
                            bytes = out.toByteArray();
                        }
                    } else {
                        call.reject("image impossible à copier");
                        return;
                    }
                    File dir = new File(getContext().getCacheDir(), "copie");
                    dir.mkdirs();
                    // L'extension donne le type de l'image aux applis où on la colle.
                    String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
                    File f = new File(dir, "image." + (ext == null ? "png" : ext));
                    try (FileOutputStream out = new FileOutputStream(f)) {
                        out.write(bytes);
                    }
                    Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
                    getActivity().runOnUiThread(() -> {
                        ClipboardManager cm = (ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
                        cm.setPrimaryClip(ClipData.newUri(getContext().getContentResolver(), "image", uri));
                        call.resolve();
                    });
                } catch (Exception e) {
                    call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
                }
            }).start();
        });
    }

    // Appelé par blobScript, dans la page ; un jeton inconnu est refusé.
    private class BlobBridge {
        private final int tabId;

        BlobBridge(int tabId) {
            this.tabId = tabId;
        }

        @JavascriptInterface
        public void begin(String token, String name, String type) {
            String mime = blobMime.get(token);
            if (mime == null) return;
            if (type != null && !type.isEmpty()) blobMime.put(token, mime = type);
            askNotifications();
            try {
                openSink(token, (name == null || name.trim().isEmpty() ? "download" : name.trim()).replaceAll("[/\\\\:*?\"<>|]", "_"), mime);
                JSObject o = new JSObject();
                o.put("id", tabId);
                o.put("file", sinkNames.get(token));
                notifyListeners("download", o);
            } catch (Exception e) {
                closeSink(token, tabId, mime, e.toString());
            }
        }

        @JavascriptInterface
        public void chunk(String token, String b64) {
            OutputStream out = sinks.get(token);
            if (out == null) return;
            try {
                out.write(Base64.decode(b64, Base64.DEFAULT));
            } catch (Exception e) {
                closeSink(token, tabId, blobMime.remove(token), e.toString());
            }
        }

        @JavascriptInterface
        public void end(String token) {
            if (sinks.containsKey(token)) closeSink(token, tabId, blobMime.remove(token), null);
        }

        @JavascriptInterface
        public void fail(String token, String error) {
            if (blobMime.containsKey(token)) closeSink(token, tabId, blobMime.remove(token), error);
        }
    }

    // État des téléchargements de DownloadManager (page des téléchargements).
    @PluginMethod
    public void downloadStatus(PluginCall call) {
        JSArray ids = call.getArray("ids", new JSArray());
        DownloadManager dm = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        JSObject res = new JSObject();
        try {
            long[] list = new long[ids.length()];
            for (int i = 0; i < list.length; i++) list[i] = ids.getLong(i);
            if (list.length > 0) {
                android.database.Cursor c = dm.query(new DownloadManager.Query().setFilterById(list));
                while (c.moveToNext()) {
                    long dmId = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_ID));
                    int st = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                    JSObject o = new JSObject();
                    o.put("state", st == DownloadManager.STATUS_SUCCESSFUL ? "done" : st == DownloadManager.STATUS_FAILED ? "failed" : "running");
                    o.put("bytes", c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)));
                    o.put("total", c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES)));
                    o.put("mime", c.getString(c.getColumnIndexOrThrow(DownloadManager.COLUMN_MEDIA_TYPE)));
                    res.put(String.valueOf(dmId), o);
                }
                c.close();
            }
        } catch (Exception ignored) {
            // liste vide
        }
        call.resolve(res);
    }

    // Ouvre un fichier téléchargé avec l'appli qui va avec.
    @PluginMethod
    public void openFile(PluginCall call) {
        String mime = call.getString("mime", "*/*");
        Long dmId = call.getLong("dm");
        Uri uri = dmId != null
            ? ((DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE)).getUriForDownloadedFile(dmId)
            : Uri.parse(call.getString("uri", ""));
        if (uri == null) {
            call.reject("fichier introuvable");
            return;
        }
        // PDF : l'interface l'ouvre dans un onglet, avec le lecteur de Zenith.
        if ("application/pdf".equalsIgnoreCase(mime) || call.getString("file", "").toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            JSObject o = new JSObject();
            o.put("pdf", uri.toString());
            call.resolve(o);
            return;
        }
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, mime == null || mime.isEmpty() ? "*/*" : mime);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getActivity().startActivity(i);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("aucune appli pour ouvrir ce fichier");
        }
    }

    private WebView tab(PluginCall call) {
        Integer id = call.getInt("id");
        WebView w = id == null ? null : tabs.get(id);
        if (w == null) call.reject("onglet inconnu");
        return w;
    }

    @PluginMethod
    public void create(PluginCall call) {
        int id = call.getInt("id", 0);
        boolean priv = Boolean.TRUE.equals(call.getBoolean("private", false));
        String url = call.getString("url");
        getBridge().executeOnMainThread(() -> {
            WebView w = makeView(id, priv);
            tabs.put(id, w);
            privateTabs.put(id, priv);
            w.setVisibility(View.GONE);
            pages.addView(w, new FrameLayout.LayoutParams(0, 0));
            if (Boolean.TRUE.equals(call.getBoolean("desktop", false))) setDesktopMode(w, true);
            if (url != null) load(w, priv, url);
            call.resolve();
        });
    }

    @PluginMethod
    public void navigate(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            WebView w = tab(call);
            if (w == null) return;
            load(w, Boolean.TRUE.equals(privateTabs.get(call.getInt("id"))), call.getString("url", "about:blank"));
            call.resolve();
        });
    }

    @PluginMethod
    public void close(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            WebView w = tab(call);
            if (w == null) return;
            int id = call.getInt("id");
            pages.removeView(w);
            w.destroy();
            tabs.remove(id);
            Boolean wasPrivate = privateTabs.remove(id);
            if (Boolean.TRUE.equals(wasPrivate) && !privateTabs.containsValue(true) && WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) {
                try {
                    ProfileStore.getInstance().deleteProfile(PRIVATE_PROFILE);
                } catch (Exception ignored) {
                    // encore utilisé par une vue en cours de destruction : effacé au prochain lancement
                }
            }
            call.resolve();
        });
    }

    // Réponse à une authentification HTTP : user et pass, ou rien pour annuler (la page 401 du site s'affiche).
    @PluginMethod
    public void httpAuth(PluginCall call) {
        Integer key = call.getInt("key");
        String user = call.getString("user");
        String pass = call.getString("pass", "");
        getBridge().executeOnMainThread(() -> {
            HttpAuthHandler handler = key == null ? null : authPending.remove(key);
            if (handler != null) {
                if (user != null) handler.proceed(user, pass);
                else handler.cancel();
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void go(PluginCall call) {
        String what = call.getString("action", "");
        getBridge().executeOnMainThread(() -> {
            WebView w = tab(call);
            if (w == null) return;
            switch (what) {
                case "back": if (w.canGoBack()) w.goBack(); break;
                case "forward": if (w.canGoForward()) w.goForward(); break;
                case "reload": w.reload(); break;
                case "stop": w.stopLoading(); break;
                default: break;
            }
            call.resolve();
        });
    }

    // panes : [{ id, x, y, w, h }] en pixels CSS ; les autres onglets sont cachés.
    @PluginMethod
    public void layout(PluginCall call) {
        JSArray panes = call.getArray("panes", new JSArray());
        getBridge().executeOnMainThread(() -> {
            List<WebView> shown = new ArrayList<>();
            float density = density(call);
            try {
                for (int i = 0; i < panes.length(); i++) {
                    JSONObject p = panes.getJSONObject(i);
                    WebView w = tabs.get(p.getInt("id"));
                    if (w == null) continue;
                    FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(Math.round((float) p.getDouble("w") * density), Math.round((float) p.getDouble("h") * density));
                    lp.leftMargin = Math.round((float) p.getDouble("x") * density);
                    lp.topMargin = Math.round((float) p.getDouble("y") * density);
                    w.setLayoutParams(lp);
                    shown.add(w);
                }
            } catch (Exception e) {
                call.reject(e.getMessage());
                return;
            }
            // Comme l'interface : une page apparaît et disparaît en fondu.
            for (WebView w : tabs.values()) {
                if (shown.contains(w)) {
                    if (w.getVisibility() == View.VISIBLE && w.getAlpha() == 1f) continue;
                    w.animate().cancel();
                    if (w.getVisibility() != View.VISIBLE) w.setAlpha(0f);
                    w.setVisibility(View.VISIBLE);
                    w.bringToFront();
                    w.animate().alpha(1f).setDuration(200);
                } else if (w.getVisibility() == View.VISIBLE) {
                    w.animate().cancel();
                    w.animate().alpha(0f).setDuration(160).withEndAction(() -> w.setVisibility(View.GONE));
                }
            }
            call.resolve();
        });
    }

    // Aperçu d'un onglet affiché (vue de tous les onglets) : image JPEG réduite, en data URL.
    @PluginMethod
    public void thumbnail(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            WebView w = tab(call);
            if (w == null) return;
            JSObject o = new JSObject();
            if (w.getVisibility() == View.VISIBLE && w.getWidth() > 0 && w.getHeight() > 0) {
                float k = 360f / w.getWidth();
                Bitmap b = Bitmap.createBitmap(360, Math.max(1, Math.round(w.getHeight() * k)), Bitmap.Config.RGB_565);
                Canvas c = new Canvas(b);
                c.scale(k, k);
                c.translate(-w.getScrollX(), -w.getScrollY());
                w.draw(c);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                b.compress(Bitmap.CompressFormat.JPEG, 70, out);
                b.recycle();
                o.put("data", "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
            }
            call.resolve(o);
        });
    }

    // Zones de l'interface (pastille, boutons) ; all : tout l'écran (panneau ouvert, accueil).
    @PluginMethod
    public void setHitRects(PluginCall call) {
        JSArray rects = call.getArray("rects", new JSArray());
        boolean all = Boolean.TRUE.equals(call.getBoolean("all", false));
        getBridge().executeOnMainThread(() -> {
            hitRects.clear();
            hitAll = all;
            float density = density(call);
            try {
                for (int i = 0; i < rects.length(); i++) {
                    JSONObject r = rects.getJSONObject(i);
                    float x = (float) r.getDouble("x") * density;
                    float y = (float) r.getDouble("y") * density;
                    hitRects.add(new RectF(x, y, x + (float) r.getDouble("w") * density, y + (float) r.getDouble("h") * density));
                }
            } catch (Exception ignored) {
                hitAll = true;
            }
            call.resolve();
        });
    }

    private JSObject certInfo(SslCertificate c, boolean secure) {
        JSObject o = new JSObject();
        o.put("secure", secure);
        if (c == null) return o;
        DateFormat f = DateFormat.getDateInstance(DateFormat.SHORT);
        o.put("issuedTo", c.getIssuedTo() != null ? c.getIssuedTo().getCName() : "");
        o.put("issuedToOrg", c.getIssuedTo() != null ? c.getIssuedTo().getOName() : "");
        o.put("issuedBy", c.getIssuedBy() != null ? c.getIssuedBy().getCName() : "");
        o.put("issuedByOrg", c.getIssuedBy() != null ? c.getIssuedBy().getOName() : "");
        if (c.getValidNotBeforeDate() != null) o.put("from", f.format(c.getValidNotBeforeDate()));
        if (c.getValidNotAfterDate() != null) o.put("until", f.format(c.getValidNotAfterDate()));
        if (android.os.Build.VERSION.SDK_INT >= 29) {
            X509Certificate x = c.getX509Certificate();
            if (x != null) {
                try {
                    byte[] d = MessageDigest.getInstance("SHA-256").digest(x.getEncoded());
                    StringBuilder sb = new StringBuilder();
                    for (int i = 0; i < d.length; i++) sb.append(i > 0 ? ":" : "").append(String.format("%02X", d[i]));
                    o.put("sha256", sb.toString());
                } catch (Exception ignored) {
                    // empreinte indisponible
                }
            }
        }
        return o;
    }

    @PluginMethod
    public void certificate(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            WebView w = tab(call);
            if (w == null) return;
            String url = w.getUrl() == null ? "" : w.getUrl();
            call.resolve(certInfo(w.getCertificate(), url.startsWith("https:") && w.getCertificate() != null));
        });
    }

    @PluginMethod
    public void setZoom(PluginCall call) {
        int percent = call.getInt("percent", 100);
        getBridge().executeOnMainThread(() -> {
            WebView w = tab(call);
            if (w == null) return;
            w.getSettings().setTextZoom(percent);
            call.resolve();
        });
    }

    private void setDesktopMode(WebView w, boolean on) {
        WebSettings s = w.getSettings();
        String def = WebSettings.getDefaultUserAgent(getContext());
        s.setUserAgentString(on ? desktopAgent(mobileAgent(def)) : mobileAgent(def));
    }

    @PluginMethod
    public void setDesktop(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getBridge().executeOnMainThread(() -> {
            WebView w = tab(call);
            if (w == null) return;
            setDesktopMode(w, on);
            w.reload();
            call.resolve();
        });
    }

    @PluginMethod
    public void find(PluginCall call) {
        String text = call.getString("text", "");
        String dir = call.getString("dir", "");
        getBridge().executeOnMainThread(() -> {
            WebView w = tab(call);
            if (w == null) return;
            if ("next".equals(dir)) w.findNext(true);
            else if ("prev".equals(dir)) w.findNext(false);
            else if (text.isEmpty()) w.clearMatches();
            else w.findAllAsync(text);
            call.resolve();
        });
    }

    @PluginMethod
    public void share(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType("text/plain");
        i.putExtra(Intent.EXTRA_SUBJECT, call.getString("title", ""));
        i.putExtra(Intent.EXTRA_TEXT, call.getString("url", ""));
        getActivity().startActivity(Intent.createChooser(i, null));
        call.resolve();
    }

    // Raccourci sur l'écran d'accueil du téléphone : rouvre l'adresse dans Zenith.
    @PluginMethod
    public void shortcut(PluginCall call) {
        String url = call.getString("url", "");
        String title = call.getString("title", url);
        String icon = call.getString("icon");
        Context ctx = getContext();
        if (!ShortcutManagerCompat.isRequestPinShortcutSupported(ctx)) {
            call.reject("unsupported");
            return;
        }
        Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse(url), ctx, MainActivity.class);
        IconCompat ic = IconCompat.createWithResource(ctx, R.mipmap.ic_launcher);
        if (icon != null && icon.startsWith("data:image")) {
            byte[] b = Base64.decode(icon.substring(icon.indexOf(',') + 1), Base64.DEFAULT);
            Bitmap bmp = android.graphics.BitmapFactory.decodeByteArray(b, 0, b.length);
            if (bmp != null) ic = IconCompat.createWithBitmap(Bitmap.createScaledBitmap(bmp, 96, 96, true));
        }
        ShortcutInfoCompat info = new ShortcutInfoCompat.Builder(ctx, "zenith-" + url.hashCode())
            .setShortLabel(title.length() > 24 ? title.substring(0, 24) : title)
            .setIcon(ic)
            .setIntent(open)
            .build();
        ShortcutManagerCompat.requestPinShortcut(ctx, info, null);
        call.resolve();
    }

    // Adresse avec laquelle Zenith a été ouvert (raccourci, lien d'une autre appli).
    @PluginMethod
    public void launchUrl(PluginCall call) {
        Intent i = getActivity().getIntent();
        JSObject o = new JSObject();
        if (i != null && Intent.ACTION_VIEW.equals(i.getAction()) && i.getData() != null) o.put("url", i.getData().toString());
        if (i != null && OPEN_DOWNLOADS.equals(i.getAction())) o.put("open", "downloads");
        call.resolve(o);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (Intent.ACTION_VIEW.equals(intent.getAction()) && intent.getData() != null) {
            JSObject o = new JSObject();
            o.put("url", intent.getData().toString());
            notifyListeners("openUrl", o);
        }
        if (OPEN_DOWNLOADS.equals(intent.getAction())) notifyListeners("openDownloads", new JSObject());
    }

    @PluginMethod
    public void clearData(PluginCall call) {
        boolean all = Boolean.TRUE.equals(call.getBoolean("all", false));
        getBridge().executeOnMainThread(() -> {
            for (WebView w : tabs.values()) w.clearHistory();
            if (all) {
                CookieManager.getInstance().removeAllCookies(null);
                WebStorage.getInstance().deleteAllData();
                for (WebView w : tabs.values()) w.clearCache(true);
            }
            call.resolve();
        });
    }

    // Mise à jour de Zenith : télécharge l'APK de la Release puis ouvre l'installateur d'Android.
    @PluginMethod
    public void installApk(PluginCall call) {
        String mime = "application/vnd.android.package-archive";
        String name = "Zenith-update.apk";
        new java.io.File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), name).delete();
        DownloadManager dm = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        DownloadManager.Request r = new DownloadManager.Request(Uri.parse(call.getString("url")));
        r.setTitle("Zenith " + call.getString("version", ""));
        r.setMimeType(mime);
        r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE);
        r.setDestinationInExternalFilesDir(getContext(), Environment.DIRECTORY_DOWNLOADS, name);
        long id = dm.enqueue(r);
        BroadcastReceiver done = new BroadcastReceiver() {
            @Override
            public void onReceive(Context ctx, Intent intent) {
                if (intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1) != id) return;
                ctx.unregisterReceiver(this);
                Uri apk = dm.getUriForDownloadedFile(id);
                JSObject o = new JSObject();
                if (apk == null) {
                    o.put("error", "download failed");
                } else {
                    Intent i = new Intent(Intent.ACTION_VIEW);
                    i.setDataAndType(apk, mime);
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    getActivity().startActivity(i);
                }
                notifyListeners("update", o);
            }
        };
        ContextCompat.registerReceiver(getContext(), done, new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE), ContextCompat.RECEIVER_EXPORTED);
        call.resolve();
    }

    @PluginMethod
    public void openDownloads(PluginCall call) {
        Intent i = new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getActivity().startActivity(i);
        call.resolve();
    }

    // Applis de VPN installées : celles qui déclarent un service VpnService.
    @PluginMethod
    public void vpnApps(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        List<ResolveInfo> found = pm.queryIntentServices(new Intent("android.net.VpnService"), 0);
        JSONArray list = new JSONArray();
        List<String> seen = new ArrayList<>();
        for (ResolveInfo r : found) {
            String pkg = r.serviceInfo.packageName;
            if (seen.contains(pkg) || pkg.equals(getContext().getPackageName())) continue;
            seen.add(pkg);
            JSObject o = new JSObject();
            o.put("id", pkg);
            o.put("name", String.valueOf(r.serviceInfo.applicationInfo.loadLabel(pm)));
            list.put(o);
        }
        JSObject res = new JSObject();
        res.put("apps", list);
        call.resolve(res);
    }

    @PluginMethod
    public void vpnStatus(PluginCall call) {
        ConnectivityManager cm = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
        boolean on = false;
        for (Network n : cm.getAllNetworks()) {
            NetworkCapabilities caps = cm.getNetworkCapabilities(n);
            if (caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) on = true;
        }
        JSObject o = new JSObject();
        o.put("on", on);
        call.resolve(o);
    }

    // Ouvre une appli installée ; sinon sa recherche dans le Play Store.
    @PluginMethod
    public void openApp(PluginCall call) {
        String pkg = call.getString("id");
        String search = call.getString("search");
        Context ctx = getContext();
        Intent i = pkg == null ? null : ctx.getPackageManager().getLaunchIntentForPackage(pkg);
        try {
            if (i == null) i = new Intent(Intent.ACTION_VIEW, Uri.parse("market://search?q=" + Uri.encode(search == null ? "vpn" : search)));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(i);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("introuvable");
        }
    }

    @PluginMethod
    public void openVpnSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_VPN_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getActivity().startActivity(i);
        call.resolve();
    }

    // VPN intégré : profil WireGuard importé (texte du .conf), lancé par la bibliothèque officielle.
    private GoBackend wg;
    private final Tunnel wgTunnel = new Tunnel() {
        @Override
        public String getName() {
            return "zenith";
        }

        @Override
        public void onStateChange(Tunnel.State state) {
            JSObject o = new JSObject();
            o.put("on", state == Tunnel.State.UP);
            notifyListeners("vpn", o);
        }
    };

    @PluginMethod
    public void wgUp(PluginCall call) {
        // Première fois : Android demande d'autoriser Zenith à créer un VPN.
        Intent ask = VpnService.prepare(getContext());
        if (ask != null) startActivityForResult(call, ask, "wgAllowed");
        else wgStart(call);
    }

    @ActivityCallback
    private void wgAllowed(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (VpnService.prepare(getContext()) != null) call.reject("autorisation refusée");
        else wgStart(call);
    }

    private void wgStart(PluginCall call) {
        String conf = call.getString("conf", "");
        new Thread(() -> {
            try {
                Config c = Config.parse(new ByteArrayInputStream(conf.getBytes(StandardCharsets.UTF_8)));
                if (wg == null) wg = new GoBackend(getContext().getApplicationContext());
                wg.setState(wgTunnel, Tunnel.State.UP, c);
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
            }
        }).start();
    }

    @PluginMethod
    public void wgDown(PluginCall call) {
        new Thread(() -> {
            try {
                if (wg != null) wg.setState(wgTunnel, Tunnel.State.DOWN, null);
                call.resolve();
            } catch (Exception e) {
                call.reject(e.toString());
            }
        }).start();
    }

    @PluginMethod
    public void wgStatus(PluginCall call) {
        JSObject o = new JSObject();
        try {
            o.put("on", wg != null && wg.getState(wgTunnel) == Tunnel.State.UP);
        } catch (Exception e) {
            o.put("on", false);
        }
        call.resolve(o);
    }

    // Navigation privée : pas d'aperçu dans les applis récentes ni de capture d'écran.
    @PluginMethod
    public void setPrivate(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getBridge().executeOnMainThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            call.resolve();
        });
    }

    // Navigateur par défaut : Android le demande (Android 10+), sinon ses réglages d'applis par défaut.
    @PluginMethod
    public void defaultBrowser(PluginCall call) {
        boolean ask = Boolean.TRUE.equals(call.getBoolean("ask", false));
        boolean held = false;
        Intent i = new Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS);
        if (android.os.Build.VERSION.SDK_INT >= 29) {
            RoleManager rm = getContext().getSystemService(RoleManager.class);
            if (rm != null && rm.isRoleAvailable(RoleManager.ROLE_BROWSER)) {
                held = rm.isRoleHeld(RoleManager.ROLE_BROWSER);
                if (!Boolean.TRUE.equals(call.getBoolean("settings", false))) i = rm.createRequestRoleIntent(RoleManager.ROLE_BROWSER);
            }
        }
        if (ask && (!held || Boolean.TRUE.equals(call.getBoolean("settings", false)))) getActivity().startActivityForResult(i, 7301);
        JSObject o = new JSObject();
        o.put("held", held);
        call.resolve(o);
    }

    @PluginMethod
    public void exit(PluginCall call) {
        getActivity().moveTaskToBack(true);
        call.resolve();
    }

    @PluginMethod
    public void info(PluginCall call) {
        JSObject o = new JSObject();
        o.put("privateProfiles", WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE));
        call.resolve(o);
    }
}
