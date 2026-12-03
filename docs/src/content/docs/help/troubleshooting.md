---
title: Troubleshooting
description: Fixes for common problems.
---

### My token lookup fails
Check the exact message against [Error messages](/halflife/reference/errors/). Most failures are a pool or wallet address pasted instead of the token mint, or a token too new for CoinGecko to have indexed yet.

### The lookup result looks stale
Results are cached for up to 5 minutes. Wait and press **Analyse token** again.

### A launchpad is missing from the chart
It has fewer than 30 followed tokens, so its curve would be too noisy to show. It appears automatically once it has enough. Its census numbers still show.

### The numbers changed since yesterday
That's expected. Every hourly run adds follow-up days, and longer follow-up confirms more deaths. The current week's report is marked *in progress* for this reason.

### An embedded chart is blank
- Check the URL is one of `/embed/survival`, `/hazard`, `/cohorts`, `/births` or `/share`.
- Some sites block iframes with a Content Security Policy. Allow halflife's domain in `frame-src`.
- Before the first confirmed deaths, mortality embeds show a locked panel. That's correct.

### "Updated" time is more than an hour old
The hourly run may be delayed or have failed. Data will catch up on the next successful run, because nothing is lost: discovery runs separately every 15 minutes. If it stays stale for several hours, [open an issue](https://github.com/Divine572/halflife/issues).

### Still stuck?
[Open an issue on GitHub](https://github.com/Divine572/halflife/issues) with the page URL and a screenshot.
