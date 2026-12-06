(function defineCantyUpdates() {
  "use strict";

  const releases = [
    {
      version: "0.10.2",
      items: [
        "Fixed chat losing its place or stopping at older messages while following live chat.",
        "Pinned messages now have a working View action and can be shown again after hiding.",
        "Added this update log and the installed version to Canty."
      ]
    },
    {
      version: "0.10.1",
      items: [
        "Chatty for Twitch is now Canty for Twitch.",
        "Added chat history limits, text-only emotes, and optional unloading of idle Twitch tabs.",
        "Improved emote loading and keyboard access to settings."
      ]
    },
    {
      version: "0.10.0",
      items: [
        "Added Find in Chat for loaded messages, with phrase and exact username search.",
        "Improved busy-chat rendering, resize handling, and scroll position retention."
      ]
    }
  ];

  function render(container, installedVersion) {
    const fragment = document.createDocumentFragment();
    for (const release of releases) {
      const section = document.createElement("section");
      section.className = "canty-update-release";
      section.dataset.release = release.version;
      section.setAttribute("aria-label", `Version ${release.version}`);
      const heading = document.createElement("h3");
      heading.textContent = release.version;
      if (release.version === installedVersion) {
        const badge = document.createElement("span");
        badge.className = "canty-update-installed";
        badge.textContent = "Installed";
        heading.append(badge);
      }
      const list = document.createElement("ul");
      for (const item of release.items) {
        const line = document.createElement("li");
        line.textContent = item;
        list.append(line);
      }
      section.append(heading, list);
      fragment.append(section);
    }
    container.replaceChildren(fragment);
  }

  globalThis.CantyUpdates = Object.freeze({ releases, render });
})();
