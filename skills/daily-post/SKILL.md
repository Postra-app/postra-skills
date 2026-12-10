---
name: daily-post
description: Publish one piece of news on every channel in Postra. Writes a long version and a short version, uses one picture or video for all of them, puts the link in a first comment, checks the calendar for clashes, and saves drafts or schedules. Use when the user wants today's post, a daily or regular post, or one announcement sent to all their channels with Postra.
---

# One post for every channel

Needs the Postra MCP connector. If the Postra tools are missing, tell the user to connect it (see the README of this repository) and stop.

## Steps

1. **Get the news.** You need: what the post says, the link (if any), when it should go out and in which timezone, and whether there is a picture or video. Ask only for what is missing, in one message.
2. **Call `integrationList`.** Use the channels the user named. None named: list them with their platforms and ask which to leave out.
3. **Call `listScheduledPosts`** for that day. If a channel already has a post within an hour of the chosen time, say so and ask whether to move this one.
4. **Call `integrationSchema`** once per platform. Note the maximum length, whether media is required, and the required settings.
5. **Fill the settings that need an id** (a Pinterest board, for example): get the list as the schema says (see "Ids in settings" in the rules below), show the names, and let the user pick. Do this once and reuse it.
6. **Write two versions, not one text pasted everywhere:**
   - **Long** (Facebook, LinkedIn, Instagram, TikTok, YouTube, Pinterest): two to four short paragraphs. Say what is new, why it matters to the reader, and what to do next.
   - **Short** (X, Bluesky, Threads, Mastodon): one or two sentences that stand on their own, inside the platform's limit.
   - Facts from the user only. Do not invent prices, dates or claims.
7. **Sort out the media.** One picture or video for all channels: a file from the library (`mediaListTool`), a public link (`uploadFromUrlTool`), or an AI graphic (`createBrandedDraft`, after telling the user it uses their AI allowance). A channel that requires media cannot be saved without it: say which ones and offer to skip them.
8. **Put the link in a first comment** on the channels that take comments, and in the `link` setting where the schema has one. Do not also paste it into the long text.
9. **Show everything before saving:** the long text, the short text, the comment, the media, and one table of channel, local time and UTC time. Wait for a yes, and ask whether to save as drafts or schedule.
10. **Call `integrationSchedulePostTool`** with one `socialPost` entry per channel.
11. **Check.** Call `listScheduledPosts` for that day and confirm every returned `postId` is there in the state you asked for. Report how many were saved and anything that failed, with its reason.
12. **After the publish time,** if the user asks how it went, call `listScheduledPosts` again: list the links of the published posts, and for a post in `ERROR` give the reason in plain words and offer to make a corrected one.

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
