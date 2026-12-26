package com.ackfix.routa;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RoutaMapPlugin.class);
        registerPlugin(RoutaUpdatePlugin.class);
        registerPlugin(RoutaAuthPlugin.class);
        registerPlugin(RoutaBillingPlugin.class);
        registerPlugin(RoutaExportPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
