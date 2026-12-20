(() => {
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  window.kymiTrack = (name, params = {}) => gtag('event', name, params);
  gtag('js', new Date());
  // Internal-traffic marker (our own verification and playtests): open any page once with ?ga_internal=1 to flag this browser
  // (per origin, kept in localStorage); ?ga_internal=0 clears it. A flagged browser sends nothing to GA4 (ga-disable switch).
  // Why not only traffic_type: measured in Chromium, gtag.js never puts config-level traffic_type on any hit, and with
  // gtag('set') every event except the first page_view carries it, so a data filter alone would leave page views counted.
  // traffic_type: 'internal' is still set as a second line of defence. Real visitors are unaffected.
  let internal = false;
  try {
    const flag = new URLSearchParams(location.search).get('ga_internal');
    if (flag === '1') localStorage.setItem('kymi:ga-internal', '1');
    else if (flag === '0') localStorage.removeItem('kymi:ga-internal');
    internal = localStorage.getItem('kymi:ga-internal') === '1';
  } catch (e) { /* storage blocked: treat as a real visitor */ }
  if (internal) {
    window['ga-disable-G-Q92BN5T9TH'] = true;
    gtag('set', { traffic_type: 'internal' });
  }
  gtag('config', 'G-Q92BN5T9TH', {
    page_location: location.origin + location.pathname,
    page_referrer: document.referrer ? new URL(document.referrer).origin : '',
    send_page_view: window.top === window,
  });

  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[href]');
    if (!link) return;
    const { hostname, pathname } = link;
    const isVocusDonation = hostname === 'vocus.cc' && pathname.startsWith('/pay/donate/');
    if (link.dataset.gaEvent === 'sponsor_click' || hostname === 'p.ecpay.com.tw' || isVocusDonation) {
      window.kymiTrack('sponsor_click', {
        sponsor_location: link.dataset.sponsorLocation || 'other',
        sponsor_provider: link.dataset.sponsorProvider ||
          (link.protocol === 'mailto:' ? 'email' : hostname === 'p.ecpay.com.tw' ? 'ecpay' : hostname === 'vocus.cc' ? 'vocus' : 'other'),
      });
    } else if (link.dataset.gaEvent === 'game_click' ||
               (hostname === 'games.kymistudio.tw' && /^\/[a-z0-9-]+\/$/.test(pathname))) {
      const name = link.dataset.gaName || link.querySelector('h3')?.textContent || link.textContent.trim();
      if (name) window.kymiTrack('game_click', { game_name: name });
    } else if (link.dataset.gaEvent === 'app_download' || ['apps.apple.com', 'play.google.com'].includes(hostname)) {
      const name = link.dataset.gaName || link.closest('article')?.querySelector('.app-entry__name, .card__name')?.textContent;
      window.kymiTrack('app_download', { app_name: name || link.textContent.trim() });
    }
  }, true);
})();
