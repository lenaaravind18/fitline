package app.fitline.jobs;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

/**
 * Edge to edge, like a native app: the status bar and the gesture/navigation bar are transparent, and the
 * page draws its own header and tab bar behind them. Android 15 ignores bar colours, so this is the only way
 * the top and bottom match the app in both light and dark mode.
 *
 * The page learns the bar heights through two CSS variables on <html>: --native-top and --native-bottom
 * (in CSS px). While the keyboard is up, the web view is shortened instead, so sticky bars sit on top of it.
 */
public class MainActivity extends BridgeActivity {
    private float top = 0, bottom = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getWindow().setStatusBarContrastEnforced(false);
            getWindow().setNavigationBarContrastEnforced(false);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            getWindow().getAttributes().layoutInDisplayCutoutMode = android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }

        WebView web = getBridge().getWebView();
        web.addJavascriptInterface(new Bars(), "FitwiseNative");

        ViewCompat.setOnApplyWindowInsetsListener(web, (v, insets) -> {
            float d = getResources().getDisplayMetrics().density;
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            boolean typing = ime.bottom > bars.bottom;
            ViewGroup.MarginLayoutParams lp = (ViewGroup.MarginLayoutParams) v.getLayoutParams();
            int margin = typing ? ime.bottom : 0;
            if (lp.bottomMargin != margin) { lp.bottomMargin = margin; v.setLayoutParams(lp); }
            top = bars.top / d;
            bottom = typing ? 0 : bars.bottom / d;
            push();
            return insets;
        });

        // Insets can arrive before the page exists; send them again once it has loaded.
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView webView) { push(); }
        });
    }

    private void push() {
        WebView web = getBridge().getWebView();
        String js = "document.documentElement.style.setProperty('--native-top','" + top + "px');"
                + "document.documentElement.style.setProperty('--native-bottom','" + bottom + "px');";
        web.post(() -> web.evaluateJavascript(js, null));
    }

    /** Called by the page when the theme changes: dark icons on a light app, light icons on a dark one. */
    private class Bars {
        @JavascriptInterface
        public void setTheme(String theme) {
            boolean light = "light".equals(theme);
            runOnUiThread(() -> {
                WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
                c.setAppearanceLightStatusBars(light);
                c.setAppearanceLightNavigationBars(light);
            });
        }
    }
}
