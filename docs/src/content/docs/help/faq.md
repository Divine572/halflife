---
title: FAQ
description: Common questions about halflife.
---

### Why are the survival charts locked?
A death needs 3 full days of low volume after the launch day, and halflife only follows tokens born after collection started (30 Nov 2026). The first death can be confirmed on 4 Dec. Before that, any survival number would be a guess. See [Data freshness](/start/freshness/).

### Why does it say "not reached" for the median?
The survival curve has been measured and is still above 50%, so the median is longer than the follow-up so far. It's a real result. If a launchpad shows **-** instead, too few of its tokens are old enough yet for a reliable curve.

### Why does a launchpad say "too few yet"?
Every day on a curve needs at least 30 tokens still at risk that day. A launchpad can have hundreds of followed tokens but only a handful old enough to measure day 1. A figure like "100% dead" from three tokens would be noise, so halflife waits.

### Why doesn't halflife use the last 90 days of launches?
CoinGecko's index keeps mostly survivors for older launch dates, so a backfill would make tokens look far longer-lived than they are. halflife records tokens as they are born instead.

### Is "dead" the same as a rug pull?
No. Dead means trading has faded to almost nothing for 3 days (under $1,000 a day by default). A rug pull usually ends in death, but most dead tokens simply lost interest.

### Can a dead token come back?
Volume can revive later, but halflife records the first death. Use the lookup's **Recent daily volume** to see a token's current activity.

### Why only 2% of pump.fun tokens?
pump.fun launches tens of thousands of tokens a day. A 2% random sample gives hundreds of tokens per day, which is plenty for precise curves, and every estimate is weighted back up, so pump.fun counts at its true size in "all tokens". The census counts every launch.

### Does halflife predict whether my token will die?
It gives a **base rate**: how tokens with a similar launch fared. It knows nothing after launch day. It's not financial advice.

### Why "unknown at launch" for authorities?
CoinGecko reports a token's mint and freeze authority as they are now. halflife only treats that as the launch value while the launch day is in progress. After that, the launch value is unknown, and using today's value would leak future information into the estimate.

### Which chains are supported?
Solana only.

### How often does it update?
Discovery runs every 15 minutes, and the site's numbers are rebuilt every hour at 5 minutes past. Lookups are live.

### Can I use the data?
Yes. The site and data files are open source under Apache 2.0 ([GitHub](https://github.com/Divine572/halflife)). Please keep the "Data from CoinGecko" attribution.
