import { Platform } from "react-native";

const ADS_ENABLED = true;
const USE_TEST_ADS = true; // እውነተኛ ማስታወቂያ እንዲታይ ስትፈልግ false አድርገው

const REAL_UNIT_ID = "ca-app-pub-2281640571588299/1216023408";

const INITIALIZATION_DELAY_MS = 3000;
const VIDEOS_BETWEEN_ADS = 6;
const MIN_SECONDS_BETWEEN_ADS = 90;
const RETRY_DELAY_MS = 30000;

type GoogleMobileAds = typeof import("react-native-google-mobile-ads");
type InterstitialAdInstance = ReturnType<
  GoogleMobileAds["InterstitialAd"]["createForAdRequest"]
>;

let started = false;
let initializing = false;
let adsSdk: GoogleMobileAds | null = null;
let ad: InterstitialAdInstance | null = null;

let loaded = false;
let loading = false;
let viewCount = 0;
let lastShownAt = 0;

let retryTimer: ReturnType<typeof setTimeout> | null = null;
let startTimer: ReturnType<typeof setTimeout> | null = null;

function getAdsSdk(): GoogleMobileAds | null {
  if (!ADS_ENABLED || Platform.OS !== "android") return null;
  if (adsSdk) return adsSdk;

  try {
    adsSdk = require("react-native-google-mobile-ads") as GoogleMobileAds;
    return adsSdk;
  } catch (error) {
    console.warn("Google Mobile Ads module unavailable.", error);
    return null;
  }
}

function getUnitId(sdk: GoogleMobileAds): string {
  if (USE_TEST_ADS || REAL_UNIT_ID.startsWith("PASTE_")) {
    return sdk.TestIds.INTERSTITIAL;
  }
  return REAL_UNIT_ID;
}

function scheduleRetry() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    loadAd();
  }, RETRY_DELAY_MS);
}

function loadAd() {
  if (!ADS_ENABLED || Platform.OS !== "android") return;
  if (loading || loaded) return;

  try {
    const sdk = getAdsSdk();
    if (!sdk) return;

    loading = true;
    const nextAd = sdk.InterstitialAd.createForAdRequest(getUnitId(sdk));
    ad = nextAd;

    nextAd.addAdEventListener(sdk.AdEventType.LOADED, () => {
      if (ad !== nextAd) return;
      loading = false;
      loaded = true;
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
    });

    nextAd.addAdEventListener(sdk.AdEventType.CLOSED, () => {
      if (ad !== nextAd) return;
      loaded = false;
      loading = false;
      ad = null;
      setTimeout(loadAd, 1000);
    });

    nextAd.addAdEventListener(sdk.AdEventType.ERROR, (error) => {
      if (ad !== nextAd) return;
      console.warn("Interstitial ad error.", error);
      loaded = false;
      loading = false;
      ad = null;
      scheduleRetry();
    });

    nextAd.load();
  } catch (error) {
    console.warn("Interstitial ad loading failed.", error);
    loaded = false;
    loading = false;
    ad = null;
    scheduleRetry();
  }
}

function initializeAds() {
  if (initializing || !ADS_ENABLED) return;
  const sdk = getAdsSdk();
  if (!sdk) return;

  initializing = true;
  try {
    void sdk
      .default()
      .initialize()
      .then(() => {
        initializing = false;
        loadAd();
      })
      .catch((error) => {
        initializing = false;
        console.warn("Google Mobile Ads initialization failed.", error);
        scheduleRetry();
      });
  } catch (error) {
    initializing = false;
    console.warn("Google Mobile Ads initialization failed.", error);
    scheduleRetry();
  }
}

/** Start ads once when the Home feed opens. */
export function startInterstitialAds() {
  if (!ADS_ENABLED || Platform.OS !== "android" || started) return;
  started = true;
  startTimer = setTimeout(() => {
    startTimer = null;
    initializeAds();
  }, INITIALIZATION_DELAY_MS);
}

/** Count video changes and show an ad every six videos when eligible. */
export function countVideoView() {
  if (!ADS_ENABLED || Platform.OS !== "android") return;

  viewCount += 1;
  if (viewCount % VIDEOS_BETWEEN_ADS !== 0) return;
  if (!ad || !loaded) return;

  const now = Date.now();
  if (now - lastShownAt < MIN_SECONDS_BETWEEN_ADS * 1000) {
    return;
  }

  const currentAd = ad;
  loaded = false;
  lastShownAt = now;

  try {
    void currentAd.show().catch((error) => {
      console.warn("Interstitial ad could not be shown.", error);
      if (ad === currentAd) {
        ad = null;
        loading = false;
        loaded = false;
        scheduleRetry();
      }
    });
  } catch (error) {
    console.warn("Interstitial ad could not be shown.", error);
    if (ad === currentAd) {
      ad = null;
      loading = false;
      loaded = false;
      scheduleRetry();
    }
  }
}
