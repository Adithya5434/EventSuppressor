const relay = (enabled) => window.postMessage({ __suppressor: true, enabled }, '*');

chrome.runtime.sendMessage({ type: 'getState' }, (res) => {
  if (chrome.runtime.lastError || !res || !res.enabled) return;
  relay(res.enabled);
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'stateUpdate' && msg.enabled) {
    relay(msg.enabled);
  }
});
