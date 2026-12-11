 if (Platform.OS !== "android") return;
  viewCount += 1;
  if (viewCount % VIDEOS_BETWEEN_ADS !== 0) return;
  if (!ad || !loaded) return;
  if (Date.now() - lastShownAt < MIN_SECONDS_BETWEEN_ADS * 1000) return;
  lastSho
