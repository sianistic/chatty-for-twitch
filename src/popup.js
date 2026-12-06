(async function initPopup() {
  const version = chrome.runtime.getManifest().version;
  document.querySelector("#installed-version").textContent = `Installed version ${version}`;
  CantyUpdates.render(document.querySelector("#release-list"), version);

  const checkbox = document.querySelector("#enabled");
  const error = document.querySelector("#settings-error");
  checkbox.disabled = true;
  try {
    const stored = await chrome.storage.sync.get("chattySettings");
    checkbox.checked = ChattyCore.sanitizeSettings(stored.chattySettings).enabled;
    checkbox.disabled = false;
  } catch {
    error.textContent = "Could not load settings. Close this menu and try again.";
    error.hidden = false;
    return;
  }

  checkbox.addEventListener("change", async () => {
    const enabled = checkbox.checked;
    checkbox.disabled = true;
    error.hidden = true;
    try {
      const stored = await chrome.storage.sync.get("chattySettings");
      const settings = ChattyCore.sanitizeSettings(stored.chattySettings);
      await chrome.storage.sync.set({
        chattySettings: { ...settings, enabled }
      });
    } catch {
      checkbox.checked = !enabled;
      error.textContent = "Could not save settings. Please try again.";
      error.hidden = false;
    } finally {
      checkbox.disabled = false;
    }
  });
})();
