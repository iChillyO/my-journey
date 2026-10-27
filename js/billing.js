/**
 * My Journey — Billing & Subscription Service
 * Centralizes Google Play Billing, product catalog, localized prices,
 * purchase token verification via Supabase Edge Function, and purchase restoration.
 */
window.Billing = (function() {
  const GATEWAY_VERIFY_URL = 'https://nikgaqbtuahtncbujgsn.supabase.co/functions/v1/verify-play-purchase';

  // Standard Product Catalog (Provisional USD defaults; overwritten dynamically by store)
  const PRODUCTS = {
    plus_monthly: {
      id: 'plus_monthly',
      basePlanId: 'monthly',
      period: 'monthly',
      name: 'My Journey Plus Monthly',
      priceText: '$4.99',
      billingText: '/ month',
      monthlyEquivalent: '$4.99 / mo',
      credits: 100,
      description: '100 AI credits every month, Writing Assistant, Brain Dump Organizer, and Goal Planner.'
    },
    plus_annual: {
      id: 'plus_annual',
      basePlanId: 'annual',
      period: 'annual',
      name: 'My Journey Plus Annual',
      priceText: '$29.99',
      billingText: '/ year',
      monthlyEquivalent: '$2.50 / mo',
      savingsBadge: 'Save 50%',
      credits: 100,
      description: 'Best value. 100 AI credits delivered each calendar month, billed annually.'
    }
  };

  // Must match verify-play-purchase. The server rejects anything else.
  const ALLOWED_PRODUCTS = new Set(['plus_monthly', 'plus_annual']);

  let selectedProductId = 'plus_annual';
  let isProcessing = false;

  function init() {
    loadStorePrices();
    setupEventListeners();
  }

  function getProducts() {
    return { ...PRODUCTS };
  }

  function getSelectedProduct() {
    return PRODUCTS[selectedProductId] || PRODUCTS.plus_annual;
  }

  function isNativeBillingSupported() {
    return !!(
      (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) ||
      (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.GooglePlayBilling) ||
      window.getDigitalGoodsService
    );
  }

  /**
   * Loads localized prices dynamically from the store if available.
   * Never hardcodes price strings in UI templates.
   */
  async function loadStorePrices() {
    try {
      // 1. Check for Capacitor Google Play Billing Plugin
      if (window.Capacitor?.Plugins?.GooglePlayBilling?.querySkuDetails) {
        const skuResult = await window.Capacitor.Plugins.GooglePlayBilling.querySkuDetails({
          productIds: Object.keys(PRODUCTS)
        });
        if (skuResult && Array.isArray(skuResult.products)) {
          skuResult.products.forEach(p => {
            if (PRODUCTS[p.productId]) {
              PRODUCTS[p.productId].priceText = p.price || PRODUCTS[p.productId].priceText;
              PRODUCTS[p.productId].currency = p.priceCurrencyCode;
            }
          });
        }
      } 
      // 2. Check for Digital Goods API (Trusted Web Activity)
      else if (window.getDigitalGoodsService) {
        const service = await window.getDigitalGoodsService('https://play.google.com/billing');
        if (service) {
          const itemDetails = await service.getDetails(Object.keys(PRODUCTS));
          if (Array.isArray(itemDetails)) {
            itemDetails.forEach(item => {
              if (PRODUCTS[item.itemId]) {
                PRODUCTS[item.itemId].priceText = item.value + ' ' + item.currency;
              }
            });
          }
        }
      }
    } catch (err) {
      console.warn('Store price query fallback to configured defaults:', err);
    }
  }

  /**
   * Initiates the purchase flow for the selected subscription product.
   */
  async function purchase(productId = selectedProductId) {
    if (isProcessing) return;

    const product = PRODUCTS[productId];
    if (!product) {
      window.App.showToast('Invalid product selected.', 'error');
      return;
    }

    // Require an authenticated account so purchases are tied permanently to user
    const session = await getAuthSession();
    if (!session || !session.user) {
      window.App.showToast('Please sign in or link your account in the top-right before subscribing.', 'warning');
      return;
    }

    isProcessing = true;
    updatePaywallUIState(true);

    try {
      let purchaseToken = null;
      let orderId = null;

      if (isNativeBillingSupported()) {
        // Native Google Play Billing Flow via Capacitor Bridge
        purchaseToken = await launchNativeBillingFlow(product);
      } else {
        // Web Staging / Sandbox Flow
        const confirmed = window.confirm(
          `Google Play Billing Confirmation:\n\nSubscribe to ${product.name} for ${product.priceText}${product.billingText}?\n\nThis will activate 100 monthly AI credits and Plus features.`
        );
        if (!confirmed) {
          isProcessing = false;
          updatePaywallUIState(false);
          return;
        }
        // Simulated token for test environment
        purchaseToken = `token_sandbox_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
        orderId = `GPA.SANDBOX-${Date.now()}`;
      }

      if (!purchaseToken) {
        throw new Error('Purchase was cancelled or no token was returned.');
      }

      window.App.showToast('Verifying purchase with Google Play...', 'info');

      // Send token to backend for server-authoritative validation & acknowledgment
      await verifyPurchaseWithBackend(purchaseToken, product.id, product.basePlanId, orderId, session.access_token);

      window.App.showToast('Subscription active! Welcome to My Journey Plus.', 'success');
      closePaywall();

      // Refresh entitlements across the app
      if (window.Entitlements && window.Entitlements.refresh) {
        await window.Entitlements.refresh();
      }
    } catch (err) {
      console.error('Purchase flow failed:', err);
      window.App.showToast(err.message || 'Purchase could not be completed.', 'error');
    } finally {
      isProcessing = false;
      updatePaywallUIState(false);
    }
  }

  /**
   * Restores existing purchases for the signed-in user.
   * Allowed Play tokens are sent to verify-play-purchase. The server stays
   * the authority: entitlements are read back after verification, then the
   * Plan pane is refreshed from that state.
   */
  async function restorePurchases() {
    const session = await getAuthSession();
    if (!session || !session.user) {
      window.App.showToast('Please sign in to restore purchases associated with your account.', 'warning');
      return;
    }

    window.App.showToast('Checking Google Play for active subscriptions...', 'info');

    let activeToken = '';

    try {
      if (isNativeBillingSupported() && window.Capacitor?.Plugins?.GooglePlayBilling?.queryPurchases) {
        const result = await window.Capacitor.Plugins.GooglePlayBilling.queryPurchases();
        const activePurchase = (result.purchases || []).find(p =>
          p && ALLOWED_PRODUCTS.has(p.productId) && p.purchaseToken
        );
        if (activePurchase) {
          activeToken = activePurchase.purchaseToken;
          const product = PRODUCTS[activePurchase.productId];
          await verifyPurchaseWithBackend(
            activePurchase.purchaseToken,
            activePurchase.productId,
            product ? product.basePlanId : null,
            activePurchase.orderId,
            session.access_token
          );
        }
      }

      // Server remains the authority. Do not grant Plus from the Play payload.
      if (window.Entitlements && window.Entitlements.refresh) {
        await window.Entitlements.refresh();
      }

      const state = window.Entitlements.getState();
      if (state.plan === 'plus' && state.status === 'active') {
        window.App.showToast('Purchases restored. Your Plus subscription is active.', 'success');
      } else {
        window.App.showToast('No active Google Play subscription found for this account.', 'info');
      }

      refreshPlanPane();
    } catch (err) {
      // Never log the purchase token. Server and Play errors can echo it.
      console.error('Failed to restore purchases');
      const safeMessage = redactPurchaseToken(err && err.message, activeToken);
      window.App.showToast(safeMessage || 'Could not restore purchases.', 'error');
    }
  }

  function refreshPlanPane() {
    if (window.Settings && typeof window.Settings.updatePlanDisplay === 'function') {
      window.Settings.updatePlanDisplay();
    }
  }

  function redactPurchaseToken(message, purchaseToken) {
    let text = message ? String(message) : '';
    if (!purchaseToken || !text) return text;
    const encoded = encodeURIComponent(purchaseToken);
    text = text.split(purchaseToken).join('[redacted]');
    if (encoded !== purchaseToken) {
      text = text.split(encoded).join('[redacted]');
    }
    return text;
  }

  /**
   * Calls the verify-play-purchase Supabase Edge Function.
   */
  async function verifyPurchaseWithBackend(purchaseToken, productId, basePlanId, orderId, accessToken) {
    const res = await fetch(GATEWAY_VERIFY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        purchaseToken,
        productId,
        basePlanId,
        orderId
      })
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.message || `Verification error: HTTP ${res.status}`);
    }

    return data;
  }

  /**
   * Native bridge runner for Capacitor Google Play Billing plugin.
   */
  async function launchNativeBillingFlow(product) {
    if (window.Capacitor?.Plugins?.GooglePlayBilling?.launchBillingFlow) {
      const res = await window.Capacitor.Plugins.GooglePlayBilling.launchBillingFlow({
        productId: product.id,
        basePlanId: product.basePlanId
      });
      return res?.purchaseToken || null;
    }
    return null;
  }

  async function getAuthSession() {
    if (!window.SupabaseClient || !window.SupabaseClient.client) return null;
    const { data: { session } } = await window.SupabaseClient.client.auth.getSession();
    return session;
  }

  /**
   * Displays the Paywall Modal and updates localized price labels.
   */
  function openPaywall(source = 'general') {
    const modal = document.getElementById('modal-subscription-paywall');
    if (!modal) return;

    renderPaywallOptions();
    window.App.openModal('modal-subscription-paywall');
    if (window.lucide) window.lucide.createIcons();
  }

  function closePaywall() {
    window.App.closeModal('modal-subscription-paywall');
  }

  function renderPaywallOptions() {
    const annualCard = document.getElementById('paywall-card-annual');
    const monthlyCard = document.getElementById('paywall-card-monthly');

    const annualPriceEl = document.getElementById('paywall-annual-price');
    const annualEqEl = document.getElementById('paywall-annual-equivalent');
    const monthlyPriceEl = document.getElementById('paywall-monthly-price');
    const subscribeBtn = document.getElementById('btn-paywall-subscribe');

    if (annualPriceEl) annualPriceEl.textContent = PRODUCTS.plus_annual.priceText;
    if (annualEqEl) annualEqEl.textContent = PRODUCTS.plus_annual.monthlyEquivalent;
    if (monthlyPriceEl) monthlyPriceEl.textContent = `${PRODUCTS.plus_monthly.priceText} / mo`;

    if (annualCard && monthlyCard) {
      if (selectedProductId === 'plus_annual') {
        annualCard.classList.add('selected');
        monthlyCard.classList.remove('selected');
      } else {
        monthlyCard.classList.add('selected');
        annualCard.classList.remove('selected');
      }
    }

    if (subscribeBtn) {
      const activeProd = getSelectedProduct();
      subscribeBtn.innerHTML = `<span>Subscribe for ${activeProd.priceText}${activeProd.billingText}</span>`;
    }
  }

  function updatePaywallUIState(busy) {
    const subscribeBtn = document.getElementById('btn-paywall-subscribe');
    if (subscribeBtn) {
      subscribeBtn.disabled = busy;
      if (busy) {
        subscribeBtn.innerHTML = '<span>Processing with Google Play...</span>';
      } else {
        const activeProd = getSelectedProduct();
        subscribeBtn.innerHTML = `<span>Subscribe for ${activeProd.priceText}${activeProd.billingText}</span>`;
      }
    }
  }

  function setupEventListeners() {
    // Plan card selection (Monthly vs Annual)
    document.addEventListener('click', (e) => {
      const annualCard = e.target.closest('#paywall-card-annual');
      if (annualCard) {
        selectedProductId = 'plus_annual';
        renderPaywallOptions();
      }

      const monthlyCard = e.target.closest('#paywall-card-monthly');
      if (monthlyCard) {
        selectedProductId = 'plus_monthly';
        renderPaywallOptions();
      }

      // Upgrade triggers across settings & app
      if (e.target.closest('#btn-upgrade-plan') || e.target.closest('.trigger-upgrade-paywall')) {
        e.preventDefault();
        openPaywall();
      }

      // Restore purchases button
      if (e.target.closest('#btn-paywall-restore') || e.target.closest('#btn-restore-purchases-settings')) {
        e.preventDefault();
        restorePurchases();
      }

      // Subscribe button
      if (e.target.closest('#btn-paywall-subscribe')) {
        e.preventDefault();
        purchase(selectedProductId);
      }
    });
  }

  return {
    init,
    getProducts,
    getSelectedProduct,
    isNativeBillingSupported,
    purchase,
    restorePurchases,
    openPaywall,
    closePaywall
  };
})();
