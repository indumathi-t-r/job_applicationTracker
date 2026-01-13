const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export async function getAuthToken(interactive = false) {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive }, (token) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(token);
      }
    });
  });
}

export async function clearAuthToken() {
  const token = await getAuthToken(false);
  if (token) {
    return new Promise((resolve, reject) => {
      chrome.identity.removeCachedAuthToken({ token }, () => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve();
        }
      });
    });
  }
}

export async function ensureHeaderRow(token, spreadsheetId, sheetName) {
  const range = `${sheetName}!A1:F1`;
  const url = `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(range)}`;
  
  const response = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${token}`
    }
  });
  
  if (!response.ok) {
    throw new Error(`Failed to read sheet: ${response.statusText}`);
  }
  
  const data = await response.json();
  
  if (!data.values || data.values.length === 0 || data.values[0].length === 0) {
    const headerRow = [
      ['Applied Date', 'Job Title', 'Company', 'URL', 'Status', 'Notes']
    ];
    
    await appendRowToSheet(token, spreadsheetId, sheetName, headerRow);
  }
}

export async function appendRowToSheet(token, spreadsheetId, sheetName, rows) {
  const range = `${sheetName}!A:F`;
  const url = `${SHEETS_API_BASE}/${spreadsheetId}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      values: rows
    })
  });
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(`Failed to append to sheet: ${errorData.error?.message || response.statusText}`);
  }
  
  return await response.json();
}
