import { Platform } from "react-native";

const ADS_ENABLED = true;
// Keep true while testing. Tapping your own real ads can get your AdMob account suspended.
// Switch to false only after the app is live on Google Play.
const USE_TEST_ADS = true;

// Paste your Interstitial ad unit ID here (looks like ca-app-pub-xxxxxxxx/xxxxxxxxxx).
const REAL_UNIT_ID = "ca-app-pub-2281640571588299/1216023408";

const INITIALIZATION_DELAY_MS = 3_000;
// Show one ad after this many videos, but never more often than the minimum gap.
const VIDEOS_BETWEEN_ADS = 6;
const MIN_SECONDS_BETWEEN_ADS = 90;

type GoogleMobileAds = typeof import("react-native-google-mobile-ads");

let started = false;
let adsSdk: GoogleMobileAds | null = null;
let ad: ReturnType<GoogleMobileAds["InterstitialAd"]["createForAdRequest"]> | null = null;
let loaded = false;
let viewCount = 0;
let lastShownAt = 0;

function getAdsSdk(): GoogleMobileAds | null {
  if (!ADS_ENABLED) return null;
  if (adsSdk) return adsSdk;
  try {
    adsSdk = require("react-native-google-mobile-ads") as GoogleMobileAds;
    return adsSdk;
  } catch (error) {
    console.warn("Google Mobile Ads could not be loaded.", error);
    return null;
  }
}

function unitId(sdk: GoogleMobileAds): string {
  if (USE_TEST_ADS || REAL_UNIT_ID.startsWith("PASTE_")) return sdk.TestIds.INTERSTITIAL;
  return REAL_UNIT_ID;
}

function loadAd() {
  if (!ADS_ENABLED) return;
  try {
    const sdk = getAdsSdk();
    if (!sdk) return;
    loaded = false;
    const next = sdk.InterstitialAd.createForAdRequest(unitId(sdk));
    ad = next;
    next.addAdEventListener(sdk.AdEventType.LOADED, () => {
      loaded = true;
    });
    next.addAdEventListener(sdk.AdEventType.CLOSED, () => {
      loadAd();
    });
    next.addAdEventListener(sdk.AdEventType.ERROR, () => {
      loaded = false;
      setTimeout(loadAd, 30_000);
    });
    next.load();
  } catch (error) {
    loaded = false;
    ad = null;
    console.warn("Google Mobile Ads could not create or load an interstitial ad.", error);
  }
}

/** Call once when the Home feed opens. Safe to call many times. */
export function startInterstitialAds() {
  if (!ADS_ENABLED || started || Platform.OS !== "android") return;
  started = true;
  setTimeout(() => {
    void (async () => {
      try {
        const sdk = getAdsSdk();
        if (!sdk) return;
        await sdk.default().initialize();
        loadAd();
      } catch (error) {
        loaded = false;
        console.warn("Google Mobile Ads initialization failed.", error);
      }
    })();
  }, INITIALIZATION_DELAY_MS);
}

/** Call each time the user moves to a new video. Shows an ad when it is time. */
export function countVideoView() {
  if (!ADS_ENABLED || Platform.OS !== "android") return;
  viewCount += 1;
  if (viewCount % VIDEOS_BETWEEN_ADS !== 0) return;
  if (!ad || !loaded) return;
  if (Date.now() - lastShownAt < MIN_SECONDS_BETWEEN_ADS * 1000) return;
  try {
    lastShownAt = Date.now();
    loaded = false;
    void ad.show().catch(() => {
      console.warn("Google Mobile Ads could not show the interstitial ad.");
      loadAd();
    });
  } catch (error) {
    console.warn("Google Mobile Ads could not show the interstitial ad.", error);
    loadAd();
  }
}
