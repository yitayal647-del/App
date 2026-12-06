import { Platform } from "react-native";
import mobileAds, { AdEventType, InterstitialAd, TestIds } from "react-native-google-mobile-ads";

// Keep true while testing. Tapping your own real ads can get your AdMob account suspended.
// Switch to false only after the app is live on Google Play.
const USE_TEST_ADS = true;

// Paste your Interstitial ad unit ID here (looks like ca-app-pub-xxxxxxxx/xxxxxxxxxx).
const REAL_UNIT_ID = "ca-app-pub-2281640571588299/1216023408";

// Show one ad after this many videos, but never more often than the minimum gap.
const VIDEOS_BETWEEN_ADS = 6;
const MIN_SECONDS_BETWEEN_ADS = 90;

let started = false;
let ad: InterstitialAd | null = null;
let loaded = false;
let viewCount = 0;
let lastShownAt = 0;

function unitId(): string {
  if (USE_TEST_ADS || REAL_UNIT_ID.startsWith("PASTE_")) return TestIds.INTERSTITIAL;
  return REAL_UNIT_ID;
}

function loadAd() {
  loaded = false;
  const next = InterstitialAd.createForAdRequest(unitId());
  ad = next;
  next.addAdEventListener(AdEventType.LOADED, () => {
    loaded = true;
  });
  next.addAdEventListener(AdEventType.CLOSED, () => {
    loadAd();
  });
  next.addAdEventListener(AdEventType.ERROR, () => {
    loaded = false;
    setTimeout(loadAd, 30000);
  });
  next.load();
}

/** Call once when the Home feed opens. Safe to call many times. */
export async function startInterstitialAds() {
  if (started || Platform.OS !== "android") return;
  started = true;
  try {
    await mobileAds().initialize();
  } catch {
    // Keep going; loading will report its own error.
  }
  loadAd();
}

/** Call each time the user moves to a new video. Shows an ad when it is time. */
export function countVideoView() {
  if (Platform.OS !== "android") return;
  viewCount += 1;
  if (viewCount % VIDEOS_BETWEEN_ADS !== 0) return;
  if (!ad || !loaded) return;
  if (Date.now() - lastShownAt < MIN_SECONDS_BETWEEN_ADS * 1000) return;
  lastShownAt = Date.now();
  loaded = false;
  ad.show().catch(() => {
    loadAd();
  });
}

