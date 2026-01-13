const SUCCESS_KEYWORDS = [
  'thank you',
  'application submitted',
  'application received',
  'confirmation',
  'successfully applied',
  'application complete'
];

let lastSubmitTime = 0;
const SUBMIT_COOLDOWN = 5000;

document.addEventListener('submit', handleFormSubmit, true);

window.addEventListener('load', checkForSuccessPage);

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'extractPageData') {
    const data = extractPageData();
    sendResponse({ success: true, data });
  }
  return true;
});

function handleFormSubmit(event) {
  const now = Date.now();
  if (now - lastSubmitTime < SUBMIT_COOLDOWN) {
    return;
  }
  lastSubmitTime = now;
  
  setTimeout(() => {
    if (looksLikeJobApplication()) {
      captureAndSend(true);
    }
  }, 1000);
}

function checkForSuccessPage() {
  const url = window.location.href.toLowerCase();
  const bodyText = document.body?.innerText?.toLowerCase() || '';
  
  const urlHasSuccessKeyword = SUCCESS_KEYWORDS.some(keyword => 
    url.includes(keyword.replace(/\s+/g, '-')) || url.includes(keyword.replace(/\s+/g, '_'))
  );
  
  const contentHasSuccessKeyword = SUCCESS_KEYWORDS.some(keyword => 
    bodyText.includes(keyword)
  );
  
  if (urlHasSuccessKeyword || contentHasSuccessKeyword) {
    if (looksLikeJobApplication()) {
      captureAndSend(true);
    }
  }
}

function looksLikeJobApplication() {
  const url = window.location.href.toLowerCase();
  const title = document.title.toLowerCase();
  
  const jobSitePatterns = [
    'linkedin.com/jobs',
    'greenhouse.io',
    'lever.co',
    'workday.com',
    'apply',
    'career',
    'job',
    'position',
    'opening'
  ];
  
  return jobSitePatterns.some(pattern => 
    url.includes(pattern) || title.includes(pattern)
  );
}

function captureAndSend(autoTriggered = false) {
  const data = extractPageData();
  data.autoTriggered = autoTriggered;
  
  chrome.runtime.sendMessage({
    action: 'logApplication',
    data: data
  }, response => {
    if (chrome.runtime.lastError) {
      console.error('Error logging application:', chrome.runtime.lastError);
      return;
    }
    
    if (response?.success && response.result?.logged) {
      console.log('Job application logged successfully');
    }
  });
}

function extractPageData() {
  const now = new Date();
  
  return {
    url: window.location.href,
    appliedDate: now.toISOString(),
    appliedDateReadable: now.toLocaleString(),
    jobTitle: extractJobTitle(),
    company: extractCompany(),
    status: 'Applied',
    notes: ''
  };
}

function extractJobTitle() {
  const ogTitle = document.querySelector('meta[property="og:title"]')?.content;
  if (ogTitle && !ogTitle.toLowerCase().includes('career') && !ogTitle.toLowerCase().includes('jobs')) {
    return cleanText(ogTitle);
  }
  
  const twitterTitle = document.querySelector('meta[name="twitter:title"]')?.content;
  if (twitterTitle && !twitterTitle.toLowerCase().includes('career') && !twitterTitle.toLowerCase().includes('jobs')) {
    return cleanText(twitterTitle);
  }
  
  const selectors = [
    '[data-test*="job-title"]',
    '[data-testid*="job-title"]',
    '.job-title',
    '.job__title',
    '.position-title',
    '[class*="jobTitle"]',
    '[class*="job-title"]',
    'h1[class*="title"]',
    'h1'
  ];
  
  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element?.innerText?.trim()) {
      const text = cleanText(element.innerText);
      if (text.length > 5 && text.length < 150) {
        return text;
      }
    }
  }
  
  const title = document.title.split('|')[0].split('-')[0].trim();
  return cleanText(title) || 'Unknown';
}

function extractCompany() {
  const ogSiteName = document.querySelector('meta[property="og:site_name"]')?.content;
  if (ogSiteName) {
    return cleanText(ogSiteName);
  }
  
  const selectors = [
    '[data-test*="company"]',
    '[data-testid*="company"]',
    '.company-name',
    '.company__name',
    '[class*="companyName"]',
    '[class*="company-name"]',
    'a[class*="company"]'
  ];
  
  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element?.innerText?.trim()) {
      const text = cleanText(element.innerText);
      if (text.length > 1 && text.length < 100) {
        return text;
      }
    }
  }
  
  const hostname = window.location.hostname.replace('www.', '');
  const parts = hostname.split('.');
  if (parts.length >= 2) {
    const companyName = parts[parts.length - 2];
    return companyName.charAt(0).toUpperCase() + companyName.slice(1);
  }
  
  return 'Unknown';
}

function cleanText(text) {
  return text
    .replace(/\s+/g, ' ')
    .replace(/[^\w\s\-&,.()]/g, '')
    .trim();
}
