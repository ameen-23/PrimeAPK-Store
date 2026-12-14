// Paste your own Adsterra codes between the backticks. Empty = no ad.
const ADS = {
  'ad-popunder': ``,
  'ad-native': ``,
  <script async fetchpriority="high" data-cfasync="false" src="https://bellnewyork.org/21/c7b7f5c9cbc86e5d2b70bf97e8f459ab"></script>
<div id="container-c7b7f5c9cbc86e5d2b70bf97e8f459ab"></div>
`,
  'ad-socialbar': ``
};
for (const [id, code] of Object.entries(ADS)) {
  if (!code.trim()) continue;
  const box = document.getElementById(id);
  // Recreate script tags so the browser runs them
  box.append(document.createRange().createContextualFragment(code));
}
