import { getSettings, saveSettings } from '../utils/storage.js';

document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  
  document.getElementById('saveBtn').addEventListener('click', handleSave);
  document.getElementById('testBtn').addEventListener('click', handleTest);
});

async function loadSettings() {
  const settings = await getSettings();
  
  document.getElementById('spreadsheetId').value = settings.spreadsheetId || '';
  document.getElementById('sheetName').value = settings.sheetName || 'Applications';
}

async function handleSave() {
  const saveBtn = document.getElementById('saveBtn');
  const spreadsheetId = document.getElementById('spreadsheetId').value.trim();
  const sheetName = document.getElementById('sheetName').value.trim() || 'Applications';
  
  if (!spreadsheetId) {
    showMessage('Please enter a Spreadsheet ID', 'error');
    return;
  }
  
  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';
  
  await saveSettings({ spreadsheetId, sheetName });
  
  saveBtn.disabled = false;
  saveBtn.textContent = 'Save Settings';
  showMessage('Settings saved successfully!', 'success');
}

async function handleTest() {
  const testBtn = document.getElementById('testBtn');
  const spreadsheetId = document.getElementById('spreadsheetId').value.trim();
  
  if (!spreadsheetId) {
    showMessage('Please save your settings first', 'error');
    return;
  }
  
  testBtn.disabled = true;
  testBtn.textContent = 'Testing...';
  
  chrome.runtime.sendMessage({ action: 'testConnection' }, response => {
    testBtn.disabled = false;
    testBtn.textContent = 'Test Connection';
    
    if (response?.success) {
      showMessage('Connection successful! Your sheet is ready to use.', 'success');
    } else {
      showMessage('Connection failed: ' + (response?.error || 'Unknown error'), 'error');
    }
  });
}

function showMessage(text, type) {
  const messageDiv = document.getElementById('message');
  messageDiv.textContent = text;
  messageDiv.className = `message ${type}`;
  
  setTimeout(() => {
    messageDiv.className = 'message';
  }, 5000);
}
