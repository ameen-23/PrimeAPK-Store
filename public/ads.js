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

  // Popunder script (loads once per page visit)
  if (!document.querySelector('script[data-primeapk-popunder]')) {
    const popunder = document.createElement('script');
    popunder.src = 'https://accountut.com/1/f116f7e92e684d0143c9b3143e85e3a4';
    popunder.async = true;
    popunder.setAttribute('data-cfasync', 'false');
    popunder.setAttribute('data-primeapk-popunder', 'true');
    document.head.appendChild(popunder);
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
})();
