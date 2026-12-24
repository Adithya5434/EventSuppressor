const TOGGLE_KEYS = ['visibility', 'blur', 'focus', 'contextmenu', 'copy', 'paste', 'cut', 'keydown', 'fullscreen'];

const defaultsMerged = (stored = {}) => {
  const map = {};
  TOGGLE_KEYS.forEach((k) => { map[k] = stored[k] === true; });
  return map;
};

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

const getSites = async () => {
  const r = await chrome.storage.local.get('sites');
  return r.sites || {};
};

const getTabOverrides = async () => {
  const r = await chrome.storage.session.get('tabOverrides');
  return r.tabOverrides || {};
};

const setTabOverrides = async (tabOverrides) => {
  await chrome.storage.session.set({ tabOverrides });
};

const sendToTab = (tabId, enabled) => {
  chrome.tabs.sendMessage(tabId, { type: 'stateUpdate', enabled }).catch(() => {});
};

const resolveState = async (tabId, hostname) => {
  const overrides = await getTabOverrides();
  if (tabId != null && overrides[tabId]) {
    return { enabled: defaultsMerged(overrides[tabId]), tabOnly: true, hostname };
  }
  const sites = await getSites();
  const siteState = hostname ? sites[hostname] : undefined;
  return { enabled: defaultsMerged(siteState), tabOnly: false, hostname };
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;

  if (msg.type === 'getState') {
    const tabId = sender.tab ? sender.tab.id : null;
    const hostname = getHostname((sender.tab && sender.tab.url) || sender.url);
    resolveState(tabId, hostname).then(sendResponse);
    return true;
  }

  if (msg.type === 'getPopupState') {
    resolveState(msg.tabId, msg.hostname).then(sendResponse);
    return true;
  }

  if (msg.type === 'setTabOnly') {
    (async () => {
      const { tabId, hostname, tabOnly } = msg;
      const overrides = await getTabOverrides();

      if (tabOnly) {
        if (!overrides[tabId]) {
          const sites = await getSites();
          overrides[tabId] = defaultsMerged(hostname ? sites[hostname] : undefined);
          await setTabOverrides(overrides);
        }
        sendResponse({ enabled: overrides[tabId], tabOnly: true, hostname });
      } else {
        delete overrides[tabId];
        await setTabOverrides(overrides);
        const sites = await getSites();
        const enabled = defaultsMerged(hostname ? sites[hostname] : undefined);
        sendToTab(tabId, enabled);
        sendResponse({ enabled, tabOnly: false, hostname });
      }
    })();
    return true;
  }

  if (msg.type === 'setToggle') {
    (async () => {
      const { tabId, hostname, key, value, tabOnly } = msg;
      if (!TOGGLE_KEYS.includes(key)) return;

      if (tabOnly) {
        const overrides = await getTabOverrides();
        const sites = await getSites();
        const current = overrides[tabId]
          ? defaultsMerged(overrides[tabId])
          : defaultsMerged(hostname ? sites[hostname] : undefined);
        current[key] = value === true;
        overrides[tabId] = current;
        await setTabOverrides(overrides);
        sendToTab(tabId, current);
        sendResponse({ enabled: current, tabOnly: true, hostname });
      } else if (hostname) {
        const sites = await getSites();
        const current = defaultsMerged(sites[hostname]);
        current[key] = value === true;
        sites[hostname] = current;
        await chrome.storage.local.set({ sites });

        const overrides = await getTabOverrides();
        const tabs = await chrome.tabs.query({});
        tabs.forEach((t) => {
          if (getHostname(t.url) === hostname && !overrides[t.id]) {
            sendToTab(t.id, current);
          }
        });
        sendResponse({ enabled: current, tabOnly: false, hostname });
      }
    })();
    return true;
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const overrides = await getTabOverrides();
  if (overrides[tabId]) {
    delete overrides[tabId];
    await setTabOverrides(overrides);
  }
});

const COMMAND_GROUPS = {
  'toggle-all': TOGGLE_KEYS,
  'toggle-visibility-focus': ['visibility', 'blur', 'focus'],
  'toggle-clipboard-keydown-menu': ['copy', 'paste', 'cut', 'keydown', 'contextmenu'],
};

const applyBatchToggle = async (tabId, hostname, keys) => {
  const overrides = await getTabOverrides();
  const hasOverride = !!overrides[tabId];

  if (hasOverride) {
    const current = defaultsMerged(overrides[tabId]);
    const nextVal = !keys.some((k) => current[k]);
    keys.forEach((k) => { current[k] = nextVal; });
    overrides[tabId] = current;
    await setTabOverrides(overrides);
    sendToTab(tabId, current);
  } else if (hostname) {
    const sites = await getSites();
    const current = defaultsMerged(sites[hostname]);
    const nextVal = !keys.some((k) => current[k]);
    keys.forEach((k) => { current[k] = nextVal; });
    sites[hostname] = current;
    await chrome.storage.local.set({ sites });

    const tabs = await chrome.tabs.query({});
    tabs.forEach((t) => {
      if (getHostname(t.url) === hostname && !overrides[t.id]) {
        sendToTab(t.id, current);
      }
    });
  }
};

chrome.commands.onCommand.addListener(async (command) => {
  const keys = COMMAND_GROUPS[command];
  if (!keys) return;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  const hostname = getHostname(tab.url);
  if (!hostname) return;

  await applyBatchToggle(tab.id, hostname, keys);
});
