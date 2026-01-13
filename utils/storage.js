export async function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(['spreadsheetId', 'sheetName'], (result) => {
      resolve({
        spreadsheetId: result.spreadsheetId || '',
        sheetName: result.sheetName || 'Applications'
      });
    });
  });
}

export async function saveSettings(settings) {
  return new Promise((resolve) => {
    chrome.storage.sync.set(settings, () => {
      resolve();
    });
  });
}

export async function isTrackingEnabled() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(['trackingEnabled'], (result) => {
      resolve(result.trackingEnabled !== false);
    });
  });
}

export async function setTrackingEnabled(enabled) {
  return new Promise((resolve) => {
    chrome.storage.sync.set({ trackingEnabled: enabled }, () => {
      resolve();
    });
  });
}

export async function getRecentLogs() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['recentLogs'], (result) => {
      const logs = result.recentLogs || [];
      const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
      const cleanedLogs = logs.filter(log => log.timestamp > oneDayAgo);
      
      if (cleanedLogs.length !== logs.length) {
        chrome.storage.local.set({ recentLogs: cleanedLogs });
      }
      
      resolve(cleanedLogs);
    });
  });
}

export async function addRecentLog(url) {
  const logs = await getRecentLogs();
  logs.push({
    url: url,
    timestamp: Date.now()
  });
  
  const trimmedLogs = logs.slice(-100);
  
  return new Promise((resolve) => {
    chrome.storage.local.set({ recentLogs: trimmedLogs }, () => {
      resolve();
    });
  });
}
