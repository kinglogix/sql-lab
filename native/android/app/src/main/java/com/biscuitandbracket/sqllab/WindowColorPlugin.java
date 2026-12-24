package com.biscuitandbracket.sqllab;

import android.graphics.Color;
import android.view.Window;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Paints the area behind the status and gesture bars in the page's colour (src/native.js calls it on day/night).
 * It shows on phones whose WebView is older than 140, where Capacitor insets the page instead of drawing under the bars.
 */
@CapacitorPlugin(name = "WindowColor")
public class WindowColorPlugin extends Plugin {

    @PluginMethod
    @SuppressWarnings("deprecation")
    public void set(PluginCall call) {
        final int color;
        try {
            color = Color.parseColor(call.getString("color", ""));
        } catch (IllegalArgumentException e) {
            call.reject("bad color");
            return;
        }
        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            window.getDecorView().setBackgroundColor(color);
            window.setStatusBarColor(color);       // ignored from Android 15, which draws the page under the bars
            window.setNavigationBarColor(color);
            call.resolve();
        });
    }
}
