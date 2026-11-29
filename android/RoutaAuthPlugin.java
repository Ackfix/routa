package com.ackfix.routa;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/* ROUTACK – connexion Google : ouvre le navigateur du téléphone (Google refuse les vues web intégrées)
   puis récupère le retour par le lien com.ackfix.routa://auth#... */
@CapacitorPlugin(name = "RoutaAuth")
public class RoutaAuthPlugin extends Plugin {
    private String pending = null;

    @Override
    public void load() {
        Intent i = getActivity().getIntent();
        if (i != null && i.getData() != null && "com.ackfix.routa".equals(i.getData().getScheme())) pending = i.getData().toString();
    }

    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) { call.reject("url"); return; }
        Intent it = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getActivity().startActivity(it);
        call.resolve();
    }

    @PluginMethod
    public void pending(PluginCall call) {
        JSObject o = new JSObject();
        o.put("url", pending == null ? "" : pending);
        pending = null;
        call.resolve(o);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (intent == null || intent.getData() == null || !"com.ackfix.routa".equals(intent.getData().getScheme())) return;
        JSObject o = new JSObject();
        o.put("url", intent.getData().toString());
        notifyListeners("auth", o, true);
    }
}
