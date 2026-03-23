const status = document.getElementById("status");

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab) {
    status.textContent = "No active tab";
    return;
  }

  const title = tab.title.replace(/\[/g, "\\[").replace(/\]/g, "\\]");
  const url = tab.url.replace(/\(/g, "%28").replace(/\)/g, "%29");
  const markdownText = `[${title}](${url})`;

  try {
    await navigator.clipboard.writeText(markdownText);
    status.textContent = "Copied!";
  } catch (e) {
    status.textContent = "Failed";
  }
})();
