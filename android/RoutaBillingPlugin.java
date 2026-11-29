package com.ackfix.routa;

import com.android.billingclient.api.*;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;

/* ROUTACK – abonnement PRO par Google Play Billing (produit « pro », formules « mensuel » et « annuel », essai 7 jours). */
@CapacitorPlugin(name = "RoutaBilling")
public class RoutaBillingPlugin extends Plugin implements PurchasesUpdatedListener {
    private BillingClient bc;
    private ProductDetails details;
    private PluginCall buyCall;

    private void ready(Runnable ok, PluginCall call) {
        if (bc == null) bc = BillingClient.newBuilder(getContext()).setListener(this)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()).build();
        if (bc.isReady()) { ok.run(); return; }
        bc.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult r) {
                if (r.getResponseCode() == BillingClient.BillingResponseCode.OK) ok.run(); else call.reject("billing " + r.getResponseCode());
            }
            @Override public void onBillingServiceDisconnected() { }
        });
    }

    private JSObject offerJson(ProductDetails.SubscriptionOfferDetails o) {
        JSObject j = new JSObject();
        j.put("plan", o.getBasePlanId());
        j.put("token", o.getOfferToken());
        JSArray ph = new JSArray();
        for (ProductDetails.PricingPhase p : o.getPricingPhases().getPricingPhaseList()) {
            JSObject x = new JSObject();
            x.put("price", p.getFormattedPrice());
            x.put("micros", p.getPriceAmountMicros());
            x.put("period", p.getBillingPeriod());
            ph.put(x);
        }
        j.put("phases", ph);
        return j;
    }

    @PluginMethod
    public void products(PluginCall call) {
        ready(() -> {
            List<QueryProductDetailsParams.Product> l = new ArrayList<>();
            l.add(QueryProductDetailsParams.Product.newBuilder().setProductId("pro").setProductType(BillingClient.ProductType.SUBS).build());
            bc.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(l).build(), (r, res) -> {
                if (r.getResponseCode() != BillingClient.BillingResponseCode.OK || res.getProductDetailsList().isEmpty()) { call.reject("no product"); return; }
                details = res.getProductDetailsList().get(0);
                JSArray offers = new JSArray();
                for (ProductDetails.SubscriptionOfferDetails o : details.getSubscriptionOfferDetails()) offers.put(offerJson(o));
                JSObject o = new JSObject(); o.put("offers", offers); call.resolve(o);
            });
        }, call);
    }

    @PluginMethod
    public void buy(PluginCall call) {
        String plan = call.getString("plan");
        if (details == null || plan == null) { call.reject("no product"); return; }
        String token = null;
        // on prend l'offre avec essai gratuit si elle existe pour cette formule
        for (ProductDetails.SubscriptionOfferDetails o : details.getSubscriptionOfferDetails()) {
            if (!plan.equals(o.getBasePlanId())) continue;
            if (token == null || o.getPricingPhases().getPricingPhaseList().size() > 1) token = o.getOfferToken();
        }
        if (token == null) { call.reject("no offer"); return; }
        List<BillingFlowParams.ProductDetailsParams> p = new ArrayList<>();
        p.add(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details).setOfferToken(token).build());
        buyCall = call;
        bc.launchBillingFlow(getActivity(), BillingFlowParams.newBuilder().setProductDetailsParamsList(p).build());
    }

    private void handle(List<Purchase> list, PluginCall call) {
        JSObject o = new JSObject();
        boolean active = false;
        if (list != null) for (Purchase p : list) {
            if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) continue;
            active = true;
            if (!p.isAcknowledged()) bc.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(), r -> { });
        }
        o.put("active", active);
        if (call != null) call.resolve(o);
    }

    @Override
    public void onPurchasesUpdated(BillingResult r, List<Purchase> list) {
        PluginCall c = buyCall; buyCall = null;
        if (r.getResponseCode() == BillingClient.BillingResponseCode.OK) handle(list, c);
        else if (c != null) { if (r.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED) { JSObject o = new JSObject(); o.put("active", false); o.put("canceled", true); c.resolve(o); } else c.reject("billing " + r.getResponseCode()); }
    }

    @PluginMethod
    public void restore(PluginCall call) {
        ready(() -> bc.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(), (r, list) -> {
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { call.reject("billing " + r.getResponseCode()); return; }
            handle(list, call);
        }), call);
    }
}
