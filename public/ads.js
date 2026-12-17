// PrimeAPK Store - Adsterra integration
// Ad scripts supplied by the site owner.
(function () {
  'use strict';

  function loadScript(src, target, attributes) {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    if (attributes) {
      for (const [key, value] of Object.entries(attributes)) {
        script.setAttribute(key, value);
      }
    }
    (target || document.body || document.head).appendChild(script);
    return script;
  }

  // Native banner ad
  const nativeSlot = document.getElementById('ad-native');
  if (nativeSlot && !document.getElementById('container-c7b7f5c9cbc86e5d2b70bf97e8f459ab')) {
    const nativeContainer = document.createElement('div');
    nativeContainer.id = 'container-c7b7f5c9cbc86e5d2b70bf97e8f459ab';
    nativeSlot.appendChild(nativeContainer);
    loadScript(
      'https://bellnewyork.org/21/c7b7f5c9cbc86e5d2b70bf97e8f459ab',
      nativeSlot,
      { fetchpriority: 'high' }
    );
  }

  // 300 x 250 display banner
  const bannerSlot = document.getElementById('ad-banner');
  if (bannerSlot) {
    window.atOptions = {
      key: '40ebb1607cd508d44b3715f86bd05f66',
      format: 'iframe',
      height: 250,
      width: 300,
      params: {}
    };
    loadScript('https://bellnewyork.org/22/40ebb1607cd508d44b3715f86bd05f66', bannerSlot);
  }

  // Social bar script
  if (!document.querySelector('script[data-primeapk-socialbar]')) {
    const socialbar = document.createElement('script');
    socialbar.src = 'https://bellnewyork.org/14/7f9ec87366801a3113ce489b2f04bf8c';
    socialbar.async = true;
    socialbar.setAttribute('data-cfasync', 'false');
    socialbar.setAttribute('data-primeapk-socialbar', 'true');
    document.body.appendChild(socialbar);
  }

  // Adsterra Smartlink advertisement
  const smartAd = document.createElement('div');
  smartAd.style.cssText = `
    margin:20px 0;
    padding:18px;
    border-radius:12px;
    background:#17221a;
    text-align:center;
    border:1px solid #36a852;
  `;

  smartAd.innerHTML = `
    <small style="color:#a5d6a7;">SPONSORED</small>
    <h3 style="color:white;">Discover Something New!</h3>
    <p style="color:#ccc;">
      Check out this special offer from our advertising partner.
    </p>
    <a href="https://auctionr.org/4/2762b5243fb9c52e3e82b9cb5a1c0952"
       target="_blank"
       rel="sponsored nofollow noopener noreferrer"
       style="display:inline-block;background:#36a852;color:white;
       padding:12px 22px;border-radius:8px;text-decoration:none;
       font-weight:bold;">
       Visit Sponsored Offer
    </a>
  `;

  const adPosition = document.getElementById('ad-native');
  if (adPosition) {
    adPosition.parentNode.insertBefore(smartAd, adPosition);
  }

})();
