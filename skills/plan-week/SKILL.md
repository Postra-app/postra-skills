---
name: plan-week
description: Plan a week of social media posts in Postra from a short brief. Checks what is already in the calendar, writes a post for each channel in that platform's own style, and saves the week as drafts or schedules it. Use when the user asks to plan, fill or schedule a week (or several days) of posts with Postra.
---

# Plan a week in Postra

Needs the Postra MCP connector. If the Postra tools are missing, tell the user to connect it (see the README of this repository) and stop.

## Steps

1. **Get the brief.** You need: what the week is about (offers, news, themes), which channels, the user's timezone, and how many posts per channel. If the user gave no number, propose 3 per channel and say so. Ask only for what is missing, in one message.
2. **Call `integrationList`.** Match the channels the user named. No channels named: list them and ask which to use.
3. **Call `listScheduledPosts`** for the week (`startDate`, `endDate` in UTC). Note the days and times already taken on each channel, so the plan fills gaps and does not double up.
4. **Call `integrationSchema`** once per platform in the plan.
5. **Write the plan.** One table: day, local time, channel, post text. Rules for the writing:
   - Each channel gets its own version. Do not paste the same text everywhere: LinkedIn takes a few short paragraphs, X one or two sentences, Instagram a caption that works under a picture.
   - Spread the posts over the week. No two posts on one channel within 4 hours.
   - Concrete facts from the brief only. Do not invent prices, dates or claims.
   - Platforms that need a picture or video (Instagram, TikTok, Pinterest, YouTube): say which posts need media and ask whether to use a file from the library (`mediaListTool`), a link (`uploadFromUrlTool`) or an AI graphic (`createBrandedDraft`). A post for these platforms without media cannot be saved.
6. **Ask for a yes,** and whether to save as drafts or schedule.
7. **Call `integrationSchedulePostTool`** with one `socialPost` entry per post.
8. **Check.** Call `listScheduledPosts` for the same week and confirm every returned `postId` is there with the state you asked for (`DRAFT` or `QUEUE`). Report: how many were saved, as what (draft or scheduled), and anything that failed with its reason.

## Exact tool inputs

- `integrationList` returns each channel's `id`, name and platform. Names repeat across platforms, so match on name and platform together, and show the platform to the user.
- `integrationSchema` takes `platform` exactly as `integrationList` returns it (for example `linkedin-page`, `instagram-standalone`, `x`) and `isPremium` (`false` unless the user has X Premium).
- `integrationSchedulePostTool` takes `socialPost`, an array with one entry per post. Every entry needs all of:
  - `integrationId`: the channel `id`
  - `isPremium`: `false` unless the user has X Premium
  - `date`: full ISO date and time in UTC, for example `2026-11-17T10:00:00.000Z`
  - `shortLink`: `false` unless the user asks for short links
  - `type`: `"draft"`, `"schedule"` or `"now"`
  - `postsAndComments`: `[{ "content": "<p>...</p>", "attachments": [] }]`. The first item is the post, later items are comments or thread parts. `attachments` is required even when empty.
  - `settings`: an array of `{ "key": ..., "value": ... }` pairs, one for each setting the schema marks as required. When the schema says no settings are needed, send `[]`. Do not send `__type`: Postra sets it itself, even though the schema lists it as required.
- The call returns a `postId` for each post. It is the `id` that `listScheduledPosts` shows. Use it to check the post was saved.
- `listScheduledPosts` returns one row per channel with `id`, `group`, `channel`, `platform`, `preview` (the first words, not the whole text), the date, `url` once published, `error`, and a state: `DRAFT`, `QUEUE` (scheduled), `PUBLISHED` or `ERROR` (failed, with the reason in `error`).

## Rules for every Postra tool call

- **Drafts by default.** Create posts with `type: "draft"` unless the user said, in this conversation, to schedule or publish. Never use `type: "now"` unless the user asked to publish now, in those words.
- **Show before you save.** Show the full text for every channel and the dates, and wait for a yes, before calling `integrationSchedulePostTool`.
- **Channels come from `integrationList`.** Use the `id` it returns. Never guess an id. If the user names a channel that is not in the list, say so and stop.
- **Ask the platform first.** Call `integrationSchema` for each platform before writing for it. It gives the maximum length and the settings that platform needs. Stay inside them, and count the length yourself, also for a draft: Postra checks a draft only for empty text, so a draft that is too long saves and fails later, when it is scheduled. X counts every link as 23 characters; the other platforms count the whole link.
- **Times are UTC.** The tools take a full ISO date and time ending in `Z`. Ask for the user's timezone if you do not know it, convert, and show both the local time and UTC in your summary.
- **Text is HTML.** Wrap every line in `<p>`. Allowed tags: `h1`, `h2`, `h3`, `u`, `strong`, `li`, `ul`, `p`. Do not put `u` and `strong` on the same text.
- **Ids in settings come from the channel, never from a guess.** When `integrationSchema` lists a tool under `tools` (for example `boards` for Pinterest), call `triggerTool` with the channel `id` and that `methodName`, show the user the names it returns, and use the `id` of the one they pick. A name is not an id. If you have no `triggerTool` (Postra added from the Claude directory or as the ChatGPT plugin), the `methodName` is itself a tool, for example `listPinterestBoards`: call it with the channel `id`.
- **Video.** Attach the video's URL from the media library. To choose the cover, pass the attachment as `{ "path": "<video URL>", "thumbnail": "<image URL>" }`. Some platforms ask for more, and `integrationSchema` says so in `rules`: Pinterest, for one, needs the cover picture as a second attachment after the video.
- **A link works best in a first comment.** To add one, put a second item in `postsAndComments`: `{ "content": "<p>https://...</p>", "attachments": [] }`. Not every platform takes comments (Pinterest does not): leave the second item out there and put the link in the post's `link` setting if the schema has one.
- **Attachments must be in the media library.** Use a URL returned by `mediaListTool`, `uploadFromUrlTool`, `generateImageTool` or `createBrandedDraft`.
- **AI images use the plan's monthly AI allowance.** Say how many images you are about to make and wait for a yes. `generateImageTool`, `createBrandedDraft` and the video tools are part of the full Postra server. If you do not have them (Postra added from the Claude directory or as the ChatGPT plugin), say so and offer a file from the media library or a public link instead.
- **Scheduled posts count towards the plan's monthly posts.** Drafts do not.
- **Moving and deleting need the user's yes.** `reschedulePost` (takes the post `id`) and `deletePost` (takes the post `group`) work in one of two ways, and the tool's own description says which. Where it says the tool only asks: it shows the user a confirmation card, and the post moves or goes only when they approve it there. Call it once per request and point the user to the card; do not ask for a "yes" in the chat instead. If the user says no card appeared (some assistants, such as terminal ones, do not show cards), tell them to move or delete the post in Postra, in the calendar. Where it says the tool moves or deletes the post (Postra added from the Claude directory or as the ChatGPT plugin): it acts at once, so first name the post, its channel and its date, and wait for a yes in the chat.
- **If a tool returns an error,** read it, fix the input and call it again. If it fails twice, show the user the error as it is.
