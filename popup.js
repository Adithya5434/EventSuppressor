const boxes = document.querySelectorAll('input[data-type]');
const scopeBar = document.getElementById('scope-bar');
const scopeButtons = document.querySelectorAll('.scope-btn');
const siteLabel = document.getElementById('site-label');

const getHostname = (url) => {
  try {
    const u = new URL(url);
    return (u.protocol === 'http:' || u.protocol === 'https:' || u.protocol === 'file:')
      ? (u.hostname || u.href)
      : null;
  } catch {
    return null;
  }
};

const setDisabled = (disabled) => {
  scopeBar.classList.toggle('disabled', disabled);
  document.querySelectorAll('.row').forEach((row) => {
    row.classList.toggle('disabled', disabled);
  });
};

let currentTabId = null;
let currentHostname = null;
let currentTabOnly = false;

const applyState = (state) => {
  currentTabOnly = !!state.tabOnly;
  scopeButtons.forEach((btn) => {
    const isActive = (btn.dataset.scope === 'tab') === currentTabOnly;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });
  boxes.forEach((box) => {
    box.checked = !!state.enabled[box.dataset.type];
  });
};

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs && tabs[0];
  currentTabId = tab ? tab.id : null;
  currentHostname = tab ? getHostname(tab.url) : null;

  if (!tab || !currentHostname) {
    siteLabel.textContent = 'Unavailable on this page';
    setDisabled(true);
    return;
  }

  siteLabel.textContent = currentHostname;

  chrome.runtime.sendMessage(
    { type: 'getPopupState', tabId: currentTabId, hostname: currentHostname },
    (res) => {
      if (chrome.runtime.lastError || !res) return;
      applyState(res);
    }
  );
});

scopeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (currentTabId == null || !currentHostname) return;
    const nextTabOnly = btn.dataset.scope === 'tab';
    if (nextTabOnly === currentTabOnly) return;

    chrome.runtime.sendMessage(
      {
        type: 'setTabOnly',
        tabId: currentTabId,
        hostname: currentHostname,
        tabOnly: nextTabOnly,
      },
      (res) => {
        if (chrome.runtime.lastError || !res) return;
        applyState(res);
      }
    );
  });
});

boxes.forEach((box) => {
  box.addEventListener('change', () => {
    if (currentTabId == null || !currentHostname) return;
    chrome.runtime.sendMessage(
      {
        type: 'setToggle',
        tabId: currentTabId,
        hostname: currentHostname,
        key: box.dataset.type,
        value: box.checked,
        tabOnly: currentTabOnly,
      },
      (res) => {
        if (chrome.runtime.lastError || !res) return;
        applyState(res);
      }
    );
  });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (currentTabId == null || !currentHostname) return;
  if ((area === 'local' && changes.sites) || (area === 'session' && changes.tabOverrides)) {
    chrome.runtime.sendMessage(
      { type: 'getPopupState', tabId: currentTabId, hostname: currentHostname },
      (res) => {
        if (chrome.runtime.lastError || !res) return;
        applyState(res);
      }
    );
  }
});
