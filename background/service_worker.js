import { getAuthToken, clearAuthToken } from '../utils/sheetsApi.js';
import { appendRowToSheet, ensureHeaderRow } from '../utils/sheetsApi.js';
import { getSettings, getRecentLogs, addRecentLog, isTrackingEnabled } from '../utils/storage.js';

const pageDataCache = new Map();

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  
  if (request.action === 'getPageData') {
    const tabId = request.tabId;
    const data = pageDataCache.get(tabId) || null;
    sendResponse({ data });
    return true;
  }
  
  if (request.action === 'authenticate') {
    getAuthToken(true)
      .then(token => sendResponse({ success: true, token }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
  
  if (request.action === 'saveToSheet') {
    handleLogApplication(request.data, null)
      .then(result => sendResponse({ success: true, result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }

  if (request.action === 'logApplication') {

    console.log('📋 Received job data:', request.data);

    handleLogApplication(request.data, sender.tab?.id)
      .then(result => sendResponse({ success: true, result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
  
  if (request.action === 'getAuthToken') {
    getAuthToken(request.interactive)
      .then(token => sendResponse({ success: true, token }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
  
  if (request.action === 'clearAuthToken') {
    clearAuthToken()
      .then(() => sendResponse({ success: true }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
  
  if (request.action === 'testConnection') {
    testSheetConnection()
      .then(result => sendResponse({ success: true, result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
});

async function handleLogApplication(data, tabId) {
  const trackingEnabled = await isTrackingEnabled();
  
  if (data.autoTriggered && !trackingEnabled) {
    return { skipped: true, reason: 'Tracking is disabled' };
  }
  
  if (data.autoTriggered) {
    const isDuplicate = await checkDuplicate(data.url);
    if (isDuplicate) {
      return { skipped: true, reason: 'Duplicate entry detected' };
    }
  }
  
  const settings = await getSettings();
  if (!settings.spreadsheetId) {
    throw new Error('Spreadsheet ID not configured. Please set it in options.');
  }
  
  const token = await getAuthToken(false);
  if (!token) {
    throw new Error('Not authenticated. Please sign in.');
  }
  
  await ensureHeaderRow(token, settings.spreadsheetId, settings.sheetName);
  
  const dateOnly = data.appliedDate ? 
    new Date(data.appliedDate).toLocaleDateString('en-CA') : // en-CA gives YYYY-MM-DD format
    new Date().toLocaleDateString('en-CA');
  
  const rowData = [
    dateOnly,
    data.jobTitle || 'Unknown',
    data.company || 'Unknown',
    data.url,
    data.status || 'Applied',
    data.notes || ''
  ];
  
  await appendRowToSheet(token, settings.spreadsheetId, settings.sheetName, [rowData]);
  
  await addRecentLog(data.url);
  
  return { logged: true, data: rowData };
}

async function checkDuplicate(url) {
  const recentLogs = await getRecentLogs();
  const thirtyMinutesAgo = Date.now() - (30 * 60 * 1000);
  
  return recentLogs.some(log => 
    log.url === url && log.timestamp > thirtyMinutesAgo
  );
}

async function testSheetConnection() {
  const settings = await getSettings();
  if (!settings.spreadsheetId) {
    throw new Error('Spreadsheet ID not configured');
  }
  
  const token = await getAuthToken(true);
  
  await ensureHeaderRow(token, settings.spreadsheetId, settings.sheetName);
  
  return { message: 'Connection successful!' };
}
