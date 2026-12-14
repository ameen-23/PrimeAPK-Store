// Paste your own Adsterra codes between the backticks. Empty = no ad.
const ADS = {
  'ad-popunder': ``,
  'ad-native': ``,
  'ad-socialbar': ``
};
for (const [id, code] of Object.entries(ADS)) {
  if (!code.trim()) continue;
  const box = document.getElementById(id);
  // Recreate script tags so the browser runs them
  box.append(document.createRange().createContextualFragment(code));
}
