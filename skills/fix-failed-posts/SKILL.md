---
name: fix-failed-posts
description: Find posts that failed to publish in Postra, explain each reason in plain words, and prepare a corrected post. Use when the user says a post did not go out, asks what failed, or wants failed posts fixed or sent again with Postra.
---

# Fix failed posts

Needs the Postra MCP connector. If the Postra tools are missing, tell the user to connect it (see the README of this repository) and stop.

## Steps

1. **Pick the period.** What the user said, or the last 7 days. Ask for the user's timezone if you do not know it.
2. **Call `listScheduledPosts`** with `startDate` and `endDate` in UTC. Keep the rows whose state is `ERROR`. None: say that nothing failed in that period and stop.
3. **Explain each failure in plain words:** channel and platform, when it was due, the first words of the text, and what `error` means. Group the same reason together. Common reasons and what fixes them:
   - **The channel has to be reconnected** (expired or revoked access, a changed password): only the user can do it, in Postra, Channels, reconnect. A new post will fail the same way until then.
   - **A setting points at the wrong thing** (a board, page or community that cannot be used): pick the right one from the list the channel's helper returns (see "Ids in settings" in the rules below).
   - **The text or media does not fit the platform** (too long, missing picture, wrong video shape): shorten the text or change the media.
   - **The platform refused it** (a duplicate, a rate limit, a policy rule): say so as it is. Do not send the same thing again unchanged.
   - Anything else: quote the error as it is.
4. **Offer a corrected post** for each failure you can fix. `listScheduledPosts` gives only the first words of a post, so ask the user to paste the full text, or confirm that the preview is all of it.
5. **Call `integrationSchema`** for the platform and rebuild the post with the fix. Reuse the original media from the library (`mediaListTool`).
6. **Show the corrected post and the new time, and wait for a yes.** A post that should have gone out earlier today can be scheduled a few minutes ahead. Do not use `type: "now"` unless the user asks to publish now, in those words.
7. **Call `integrationSchedulePostTool`,** then check with `listScheduledPosts`.
8. **Offer to remove the failed post** so it does not sit in the calendar. Only after the user says yes, call `deletePost` once with its `group`. If the tool shows a confirmation card, point the user to it; see "Moving and deleting" in the rules below.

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
