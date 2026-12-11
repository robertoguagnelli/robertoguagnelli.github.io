/* Public, cached statistics snapshot. API credentials stay in GitHub Actions. */
(() => {
  "use strict";
  const url = "https://raw.githubusercontent.com/robertoguagnelli/robertoguagnelli.github.io/main/data/youtube-views.json";
  const numbers = new Intl.NumberFormat("en-US");
  const dates = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const groups = {
    "hello-kitty": ["UtyX3vJS2Jg", "IZCFqFUEEs4", "lQkqCbD5xjA", "yhB7mqeHj2M", "3Zl6nbD3-Cg"],
    "bloodborne": ["vsmWQz2lhzA", "EMAHHL9kIEw", "F6NJa_GhUqs", "a63UAhVW6BE", "Wik8COe7CK4", "i34IQMzCZWA", "NBR6UOKmEdg", "BlGtw3RIerQ", "NNrgATsy2PQ", "xjkpJIuGYzo"]
  };
  const isCount = value => Number.isSafeInteger(value) && value >= 0;

  async function refreshViews() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(url, { credentials: "omit", cache: "no-cache", referrerPolicy: "no-referrer", signal: controller.signal });
      if (!response.ok) return;
      const data = await response.json();
      const updated = new Date(data.updated_at);
      if (!Number.isFinite(updated.getTime()) || updated.getTime() > Date.now() + 300000) return;
      for (const [name, ids] of Object.entries(groups)) {
        const project = data.projects?.[name];
        if (!ids.every(id => isCount(data.videos?.[id])) ||
            project?.video_count !== ids.length ||
            !isCount(project.views) ||
            project.views !== ids.reduce((sum, id) => sum + data.videos[id], 0)) return;
      }
      document.querySelectorAll("[data-view-total]").forEach(el => {
        const count = data.projects[el.dataset.viewTotal]?.views;
        if (isCount(count)) el.textContent = numbers.format(count);
      });
      document.querySelectorAll("[data-video-views]").forEach(el => {
        const count = data.videos[el.dataset.videoViews];
        if (isCount(count)) el.textContent = numbers.format(count);
      });
      document.querySelectorAll("[data-views-date]").forEach(el => {
        el.textContent = dates.format(updated);
        el.title = "Last successful YouTube statistics check (UTC): " + updated.toISOString();
      });
    } catch {
      // Preserve the last rendered values and their date on all network errors.
    } finally {
      clearTimeout(timeout);
    }
  }
  refreshViews();
  setInterval(refreshViews, 3600000);
})();
