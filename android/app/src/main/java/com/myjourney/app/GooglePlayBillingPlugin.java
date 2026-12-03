package com.myjourney.app;

import android.app.Activity;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.PluginMethod;

import org.json.JSONArray;
import org.json.JSONException;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Thin bridge to Google Play Billing for the web layer (js/billing.js).
 *
 * Methods used by the web layer:
 * - querySkuDetails({ productIds })      -> { products: [{ productId, price, currency, priceAmountMicros }] }
 * - launchBillingFlow({ productId, basePlanId }) -> { purchaseToken, orderId } (purchaseToken null when cancelled)
 * - queryPurchases()                     -> { purchases: [{ productId, purchaseToken, orderId }] }
 *
 * Purchases are NOT acknowledged here. The server (verify-play-purchase)
 * verifies the token and is the authority for entitlement. Prices come only
 * from Google Play; nothing is hardcoded.
 */
@CapacitorPlugin(name = "GooglePlayBilling")
public class GooglePlayBillingPlugin extends Plugin implements PurchasesUpdatedListener {

    private BillingClient billingClient;
    private PluginCall pendingPurchaseCall;

    private interface Ready {
        void run(BillingClient client);
    }

    private void withClient(final PluginCall call, final Ready ready) {
        if (billingClient == null) {
            billingClient = BillingClient.newBuilder(getContext())
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .build();
        }
        if (billingClient.isReady()) {
            ready.run(billingClient);
            return;
        }
        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult result) {
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    ready.run(billingClient);
                } else {
                    call.reject("billing_unavailable");
                }
            }

            @Override
            public void onBillingServiceDisconnected() {
                // The next call reconnects.
            }
        });
    }

    private void queryDetails(BillingClient client, List<String> ids, final DetailsCallback cb) {
        List<QueryProductDetailsParams.Product> products = new ArrayList<>();
        for (String id : ids) {
            products.add(QueryProductDetailsParams.Product.newBuilder()
                .setProductId(id)
                .setProductType(BillingClient.ProductType.SUBS)
                .build());
        }
        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder().setProductList(products).build();
        client.queryProductDetailsAsync(params, (result, detailsList) -> {
            if (result.getResponseCode() != BillingClient.BillingResponseCode.OK || detailsList == null) {
                cb.done(null);
            } else {
                cb.done(detailsList);
            }
        });
    }

    private interface DetailsCallback {
        void done(@Nullable List<ProductDetails> details);
    }

    /** Picks the base-plan offer (no promo offer id), preferring the requested base plan id. */
    @Nullable
    private static ProductDetails.SubscriptionOfferDetails pickOffer(ProductDetails details, @Nullable String basePlanId) {
        List<ProductDetails.SubscriptionOfferDetails> offers = details.getSubscriptionOfferDetails();
        if (offers == null || offers.isEmpty()) return null;
        ProductDetails.SubscriptionOfferDetails fallback = null;
        for (ProductDetails.SubscriptionOfferDetails offer : offers) {
            if (offer.getOfferId() != null) continue;
            if (basePlanId != null && basePlanId.equals(offer.getBasePlanId())) return offer;
            if (fallback == null) fallback = offer;
        }
        return fallback;
    }

    @PluginMethod
    public void querySkuDetails(final PluginCall call) {
        final List<String> ids = new ArrayList<>();
        try {
            JSONArray arr = call.getData().getJSONArray("productIds");
            for (int i = 0; i < arr.length(); i++) ids.add(arr.getString(i));
        } catch (JSONException e) {
            call.reject("invalid_product_ids");
            return;
        }
        if (ids.isEmpty()) {
            call.reject("invalid_product_ids");
            return;
        }
        withClient(call, client -> queryDetails(client, ids, details -> {
            if (details == null) {
                call.reject("details_unavailable");
                return;
            }
            JSArray out = new JSArray();
            for (ProductDetails pd : details) {
                ProductDetails.SubscriptionOfferDetails offer = pickOffer(pd, null);
                if (offer == null) continue;
                List<ProductDetails.PricingPhase> phases = offer.getPricingPhases().getPricingPhaseList();
                if (phases.isEmpty()) continue;
                // The last phase is the recurring price.
                ProductDetails.PricingPhase phase = phases.get(phases.size() - 1);
                JSObject item = new JSObject();
                item.put("productId", pd.getProductId());
                item.put("price", phase.getFormattedPrice());
                item.put("currency", phase.getPriceCurrencyCode());
                item.put("priceAmountMicros", phase.getPriceAmountMicros());
                out.put(item);
            }
            JSObject res = new JSObject();
            res.put("products", out);
            call.resolve(res);
        }));
    }

    @PluginMethod
    public void launchBillingFlow(final PluginCall call) {
        final String productId = call.getString("productId");
        final String basePlanId = call.getString("basePlanId");
        final Activity activity = getActivity();
        if (productId == null || activity == null) {
            call.reject("invalid_request");
            return;
        }
        if (pendingPurchaseCall != null) {
            call.reject("purchase_in_progress");
            return;
        }
        withClient(call, client -> queryDetails(client, Collections.singletonList(productId), details -> {
            if (details == null || details.isEmpty()) {
                call.reject("details_unavailable");
                return;
            }
            ProductDetails pd = details.get(0);
            ProductDetails.SubscriptionOfferDetails offer = pickOffer(pd, basePlanId);
            if (offer == null) {
                call.reject("offer_unavailable");
                return;
            }
            BillingFlowParams.ProductDetailsParams pdp = BillingFlowParams.ProductDetailsParams.newBuilder()
                .setProductDetails(pd)
                .setOfferToken(offer.getOfferToken())
                .build();
            BillingFlowParams flow = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(pdp))
                .build();
            pendingPurchaseCall = call;
            activity.runOnUiThread(() -> {
                BillingResult started = client.launchBillingFlow(activity, flow);
                if (started.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    PluginCall pending = pendingPurchaseCall;
                    pendingPurchaseCall = null;
                    if (pending != null) pending.reject("billing_flow_failed");
                }
            });
        }));
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult result, @Nullable List<Purchase> purchases) {
        PluginCall call = pendingPurchaseCall;
        pendingPurchaseCall = null;
        if (call == null) return;

        int code = result.getResponseCode();
        if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
            JSObject res = new JSObject();
            res.put("purchaseToken", JSObject.NULL);
            call.resolve(res);
            return;
        }
        if (code != BillingClient.BillingResponseCode.OK || purchases == null) {
            call.reject("purchase_failed");
            return;
        }
        for (Purchase purchase : purchases) {
            if (purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                JSObject res = new JSObject();
                res.put("purchaseToken", purchase.getPurchaseToken());
                res.put("orderId", purchase.getOrderId());
                call.resolve(res);
                return;
            }
        }
        // Pending purchases carry no usable token yet.
        call.reject("purchase_pending");
    }

    @PluginMethod
    public void queryPurchases(final PluginCall call) {
        withClient(call, client -> client.queryPurchasesAsync(
            QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(),
            (result, purchases) -> {
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    call.reject("query_failed");
                    return;
                }
                JSArray out = new JSArray();
                for (Purchase purchase : purchases) {
                    if (purchase.getPurchaseState() != Purchase.PurchaseState.PURCHASED) continue;
                    for (String productId : purchase.getProducts()) {
                        JSObject item = new JSObject();
                        item.put("productId", productId);
                        item.put("purchaseToken", purchase.getPurchaseToken());
                        item.put("orderId", purchase.getOrderId());
                        out.put(item);
                    }
                }
                JSObject res = new JSObject();
                res.put("purchases", out);
                call.resolve(res);
            }));
    }
}
