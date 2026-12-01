/**
 * Pay Your Bill.
 *
 * Square's Web Payments SDK draws the card field in a Square-hosted frame and
 * turns the card into a one-time token; this page never sees the card number.
 * The token goes to /api/pay, which charges it with Square (src/payments.js).
 *
 * Nothing loads until /api/pay/config says payments are set up; until then
 * the page says to call instead.
 */
(function () {
  'use strict';

  const form = document.getElementById('payment-form');
  if (!form) return;

  const els = {
    unavailable: document.getElementById('pay-unavailable'),
    testBanner: document.getElementById('pay-test-banner'),
    invoice: document.getElementById('invoice-number'),
    amount: document.getElementById('amount'),
    name: document.getElementById('customer-name'),
    email: document.getElementById('customer-email'),
    button: document.getElementById('pay-button'),
    status: document.getElementById('pay-status'),
    success: document.getElementById('pay-success'),
    successText: document.getElementById('pay-success-text'),
    receipt: document.getElementById('pay-receipt'),
  };

  const money = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

  /** Same rules as the server: digits, optional commas and $, up to 2 decimals. */
  function amountValue() {
    const s = els.amount.value.replace(/[$,\s]/g, '');
    return /^\d{1,9}(\.\d{1,2})?$/.test(s) ? Number(s) : null;
  }

  function setStatus(message, kind) {
    els.status.textContent = message || '';
    els.status.className = 'pay-status' + (kind ? ' is-' + kind : '');
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('could not load ' + src));
      document.head.appendChild(s);
    });
  }

  function newKey() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  }

  async function start() {
    let cfg;
    try {
      cfg = await (await fetch('/api/pay/config', { cache: 'no-store' })).json();
    } catch (e) {
      return; // not configured, or no server: leave "call us" showing
    }
    if (!cfg || !cfg.ready) return;

    try {
      await loadScript(cfg.sdkUrl);
    } catch (e) {
      return; // Square unreachable: leave "call us" showing
    }

    let card;
    try {
      const payments = window.Square.payments(cfg.applicationId, cfg.locationId);
      card = await payments.card();
      await card.attach('#card-container');
    } catch (e) {
      // Wrong IDs, or Square refusing this domain: keep "call us" showing
      // rather than a form that can't take a card.
      console.warn('Square card field unavailable:', e && e.message);
      return;
    }

    let turnstileWidget = null;
    if (cfg.turnstileSiteKey) {
      await loadScript('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit');
      turnstileWidget = window.turnstile.render('#turnstile', { sitekey: cfg.turnstileSiteKey });
    }

    els.unavailable.hidden = true;
    form.hidden = false;
    els.testBanner.hidden = cfg.environment !== 'sandbox';

    const updateButton = () => {
      const v = amountValue();
      els.button.textContent = v ? 'Pay ' + money(v) : 'Pay';
    };
    els.amount.addEventListener('input', updateButton);
    els.amount.addEventListener('blur', () => {
      const v = amountValue();
      if (v) els.amount.value = v.toFixed(2);
    });

    let busy = false;
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy) return;

      const amount = amountValue();
      const invoice = els.invoice.value.trim();
      const name = els.name.value.trim();
      const email = els.email.value.trim();

      if (!invoice) { setStatus('Please enter your invoice or job number.', 'error'); els.invoice.focus(); return; }
      if (amount === null) { setStatus('Please enter the amount as a number, like 1850.00.', 'error'); els.amount.focus(); return; }
      if (amount < cfg.minDollars || amount > cfg.maxDollars) {
        setStatus('Online payments must be between ' + money(cfg.minDollars) + ' and ' + money(cfg.maxDollars) + '. For other amounts, please call (828) 262-5593.', 'error');
        els.amount.focus(); return;
      }
      if (!name) { setStatus('Please enter your name.', 'error'); els.name.focus(); return; }
      if (!/^[^@\s]+@[^@\s.]+\.[^@\s]+$/.test(email)) { setStatus("That email address doesn't look right. Please check it.", 'error'); els.email.focus(); return; }

      let turnstileToken;
      if (turnstileWidget !== null) {
        turnstileToken = window.turnstile.getResponse(turnstileWidget);
        if (!turnstileToken) { setStatus('Please complete the security check.', 'error'); return; }
      }

      busy = true;
      els.button.disabled = true;
      setStatus('Processing your payment…', 'info');

      try {
        const parts = name.split(/\s+/);
        // Square decides from these whether the card's bank needs to verify
        // the buyer, and shows that step itself if so.
        const tokenResult = await card.tokenize({
          amount: amount.toFixed(2),
          currencyCode: 'USD',
          intent: 'CHARGE',
          customerInitiated: true,
          sellerKeyedIn: false,
          billingContact: {
            givenName: parts.length > 1 ? parts.slice(0, -1).join(' ') : name,
            familyName: parts.length > 1 ? parts[parts.length - 1] : '',
            email: email,
          },
        });

        if (tokenResult.status !== 'OK') {
          const detail = tokenResult.errors && tokenResult.errors[0] && tokenResult.errors[0].message;
          setStatus(detail || 'Please check your card details and try again.', 'error');
          return;
        }

        let result;
        try {
          const res = await fetch('/api/pay', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              sourceId: tokenResult.token,
              idempotencyKey: newKey(),
              amount: amount.toFixed(2),
              invoice, name, email, turnstileToken,
            }),
          });
          result = await res.json();
        } catch (e) {
          // The card may have been charged even though no answer came back.
          setStatus("We couldn't confirm whether your payment went through. Please check your email for a receipt before trying again, or call (828) 262-5593.", 'error');
          return;
        }

        if (result.ok) {
          form.hidden = true;
          els.successText.textContent = money(result.amount) + ' for invoice ' + invoice + '. A receipt is on its way to ' + email + '.';
          if (result.receiptUrl) { els.receipt.href = result.receiptUrl; els.receipt.hidden = false; }
          els.success.hidden = false;
          els.success.focus();
          return;
        }
        setStatus(result.message || 'We couldn\'t process that payment. Please try again, or call (828) 262-5593.', 'error');
      } finally {
        busy = false;
        els.button.disabled = false;
        // A bot-check token can only be used once.
        if (turnstileWidget !== null) window.turnstile.reset(turnstileWidget);
      }
    });
  }

  start();
})();
