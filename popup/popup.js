import { getSettings, setTrackingEnabled, isTrackingEnabled } from '../utils/storage.js';

let currentPageData = null;

document.addEventListener('DOMContentLoaded', async () => {
  await loadAuthStatus();
  await loadTrackingStatus();
  await loadPageData();
  
  document.getElementById('signInOutBtn').addEventListener('click', handleSignInOut);
  document.getElementById('trackingToggle').addEventListener('change', handleTrackingToggle);
  document.getElementById('logNowBtn').addEventListener('click', handleLogNow);
  document.getElementById('optionsLink').addEventListener('click', openOptions);
});

async function loadAuthStatus() {
  const statusBadge = document.getElementById('authStatus');
  const signInOutBtn = document.getElementById('signInOutBtn');
  
  chrome.runtime.sendMessage({ action: 'getAuthToken', interactive: false }, response => {
    if (response?.success && response.token) {
      statusBadge.textContent = '✓ Signed In';
      statusBadge.className = 'status-badge signed-in';
      signInOutBtn.textContent = 'Sign Out';
    } else {
      statusBadge.textContent = '✗ Not Signed In';
      statusBadge.className = 'status-badge signed-out';
      signInOutBtn.textContent = 'Sign In';
    }
  });
}

async function loadTrackingStatus() {
  const trackingEnabled = await isTrackingEnabled();
  document.getElementById('trackingToggle').checked = trackingEnabled;
}

async function loadPageData() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  
  if (!tab?.id) return;
  
  try {
    const response = await chrome.tabs.sendMessage(tab.id, { action: 'extractPageData' });
    
    if (response?.success && response.data) {
      currentPageData = response.data;
      updatePreview(response.data);
    }
  } catch (error) {
    console.error('Error extracting page data:', error);
    updatePreview(null);
  }
}

function updatePreview(data) {
  if (!data) {
    document.getElementById('previewTitle').textContent = '-';
    document.getElementById('previewCompany').textContent = '-';
    document.getElementById('previewUrl').textContent = '-';
    document.getElementById('previewDate').textContent = '-';
    return;
  }
  
  document.getElementById('previewTitle').textContent = data.jobTitle || 'Unknown';
  document.getElementById('previewCompany').textContent = data.company || 'Unknown';
  document.getElementById('previewUrl').textContent = data.url || '-';
  document.getElementById('previewDate').textContent = data.appliedDateReadable || new Date().toLocaleString();
}

async function handleSignInOut() {
  const signInOutBtn = document.getElementById('signInOutBtn');
  const statusBadge = document.getElementById('authStatus');
  
  if (signInOutBtn.textContent === 'Sign In') {
    signInOutBtn.disabled = true;
    signInOutBtn.textContent = 'Signing in...';
    
    chrome.runtime.sendMessage({ action: 'getAuthToken', interactive: true }, response => {
      if (response?.success && response.token) {
        statusBadge.textContent = '✓ Signed In';
        statusBadge.className = 'status-badge signed-in';
        signInOutBtn.textContent = 'Sign Out';
        showMessage('Successfully signed in!', 'success');
      } else {
        statusBadge.textContent = '✗ Not Signed In';
        statusBadge.className = 'status-badge signed-out';
        signInOutBtn.textContent = 'Sign In';
        showMessage('Sign in failed: ' + (response?.error || 'Unknown error'), 'error');
      }
      signInOutBtn.disabled = false;
    });
  } else {
    chrome.runtime.sendMessage({ action: 'clearAuthToken' }, () => {
      statusBadge.textContent = '✗ Not Signed In';
      statusBadge.className = 'status-badge signed-out';
      signInOutBtn.textContent = 'Sign In';
      showMessage('Signed out successfully', 'success');
    });
  }
}

async function handleTrackingToggle(event) {
  const enabled = event.target.checked;
  await setTrackingEnabled(enabled);
  showMessage(enabled ? 'Auto-tracking enabled' : 'Auto-tracking disabled', 'success');
}

async function handleLogNow() {
  const logNowBtn = document.getElementById('logNowBtn');
  
  if (!currentPageData) {
    showMessage('Unable to extract page data', 'error');
    return;
  }
  
  logNowBtn.disabled = true;
  logNowBtn.textContent = 'Logging...';
  
  currentPageData.autoTriggered = false;
  
  chrome.runtime.sendMessage({
    action: 'logApplication',
    data: currentPageData
  }, response => {
    logNowBtn.disabled = false;
    logNowBtn.textContent = 'Log This Application';
    
    if (response?.success && response.result?.logged) {
      showMessage('Application logged successfully! ✓', 'success');
    } else if (response?.success && response.result?.skipped) {
      showMessage('Skipped: ' + response.result.reason, 'error');
    } else {
      showMessage('Error: ' + (response?.error || 'Unknown error'), 'error');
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

function openOptions(event) {
  event.preventDefault();
  chrome.runtime.openOptionsPage();
}
