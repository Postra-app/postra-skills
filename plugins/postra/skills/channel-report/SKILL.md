---
name: channel-report
description: Write a plain-words performance report for the social channels connected to Postra, with the numbers for a period and what changed. Use when the user asks how their channels or posts did, or wants a weekly or monthly social media report from Postra.
---

# Channel report

Needs the Postra MCP connector. If the Postra tools are missing, tell the user to connect it (the plugin brings the connector; they sign in once) and stop. This skill only reads. It changes nothing.

## Steps

1. **Pick the period:** what the user said, or the last 7 days. For a monthly report use 30.
2. **Call `integrationList`.** Report on the channels the user named, or on all of them. Names repeat across platforms, so always show the platform next to the name, in words (`linkedin-page` is LinkedIn Page, `instagram-standalone` is Instagram, `gmb` is Google Business Profile, `x` is X).
3. **Call `getAnalytics`** once per channel with its `integrationId` and `days`. Each metric comes back with a `label` and a list of `{ total, date }` points:
   - Many points, one per day: add them up for the period. Added daily reach is not the number of different people reached, so call it "reach (sum of daily reach)".
   - One point dated today: a running total, not a number for the period (TikTok views and likes are lifetime or for the last 20 videos). Say so.
   - A metric with `average` or a `unit` of `percent`: a rate. Never add it up; give its `summary` or the average.
   - `total` can be text, such as `"508"`: read it as a number.
   - Platforms report with a delay: a series can end a day or more before today. Give the dates the numbers cover.
   - `percentageChange` compares the second half of the period with the first half, not with the period before. Say that when you use it. On a single point it is 0 and means nothing.
   - All zeros is different from nothing: say "no activity recorded" for zeros, and "no analytics available for this channel" for an empty list.
4. **Call `listScheduledPosts`** for the same period (`startDate`, `endDate` as full ISO date and time in UTC) to count what was published on each channel (state `PUBLISHED`) and what failed (state `ERROR`, the reason in `error`). Posts carry the channel's name and `platform`, not its id, so match them to channels on both. For a month with many posts, ask one week at a time: the full list can be too long for one answer. The list is not in date order.
5. **Write the report:**
   - One line at the top: the single most important thing that happened.
   - One short table: channel, followers, the two or three numbers the platform gives (reach, engagement, views), posts published. Show followers only when the platform gives a total; a daily gain is not the follower count, and most platforms give neither.
   - Two or three sentences on what changed and a likely reason, tied to what was posted. If it is a guess, say so.
   - Failed posts, with the reason in plain words (the `error` is the platform's own code, such as `invalid_blocks`).
   - One suggestion for the next period.
6. **Be exact about what you do not know.** Platforms give different numbers, and some give none. Do not estimate a number a platform did not give. Do not compare with an earlier period unless you fetched that period too.
