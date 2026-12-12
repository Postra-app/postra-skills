---
name: promo-video
description: Put one promotional video together from several clips in the user's Postra media library, in order, each cut to the part wanted, with a line of text on a clip and an end card with the logo, and then post it with Postra. Use when the user asks to join, combine or stitch clips, to make a promo video, an ad or a reel out of several clips, or to add text or a logo ending to a video with Postra.
---

# A promotional video from several clips

Needs the Postra MCP connector, connected as **the full server** (a custom connector or an API key, see the README of this repository). The tool that joins clips, `assembleVideoTool`, is not in Postra from the Claude directory or the ChatGPT plugin.

**If `assembleVideoTool` is missing but other Postra tools are there,** the user has the directory version. Say so, and offer the two ways on:
- join the clips by hand in Postra: Studio, Video, **Join clips** (https://app.postra.co.uk/studio?mode=video), then come back and you will post the finished video (go to step 7);
- or connect Postra as the full server and ask again.

If no Postra tool is there at all, tell the user to connect Postra and stop.

## What this can and cannot do

- **Can:** join up to 10 clips into one video of up to 90 seconds; use a part of a clip, by seconds; put one line of text on a clip; end with a card that shows the Brand Kit's logo and a line of text; make the video vertical, horizontal or square.
- **Cannot:** watch a clip, so it cannot find "the best part" or read what is said in it; write captions from speech (Postra does that in Studio, Video, AI Captions); add music or a voice; record a screen; replace what is shown on a screen inside a clip. Say so plainly when asked, and do not guess.

## Steps

1. **Find the clips.** Call `mediaListTool` (search by file name when the user names one). Show the user the videos it returns, by name, and agree which ones go in and in what order. A file on their computer or a link is not in the library yet: a public link can be copied in with `uploadFromUrlTool`, a file must be uploaded in Postra, in Media. A missing scene can be made with AI first, with the `video-post` skill (that uses the monthly AI video allowance; joining clips does not).
2. **Ask for what you cannot see.** For each clip: use all of it, or from which second to which second? Any text on it (one line, up to 140 characters)? You cannot watch the clips, so the seconds and the text come from the user. Never invent them.
3. **Agree the ending and the shape.** An end card with the logo, with a line under it such as a web address (up to 80 characters), or no end card. The shape: leave it out to keep the shape of the first clip, or `vertical` for reels, shorts and TikTok, `horizontal` for YouTube and feeds, `square`.
4. **Show the plan and wait for a yes:** the clips in order with their seconds and text, the end card, the shape, and the total length. More than 90 seconds or more than 10 clips will be refused: shorten it with the user first.
5. **Call `assembleVideoTool` once.** It only starts the video. Tell the user it takes a minute or two, that Postra will notify them, and that the video will be in their media library. Do not call the tool again for the same video and do not wait in a loop. One video is made at a time for a workspace, and 20 a day: if the tool says another one is being made, tell the user and wait for them.
6. **When the user comes back,** find the video with `mediaListTool`: it is the newest video. Give them its link and ask them to watch it. To change something, go back to step 2 and make a new one; the old one stays in the library until they delete it in Postra.
7. **Post it.** Follow steps 5 to 10 of the `video-post` skill: the cover, `integrationList` and `integrationSchema` for each platform, the caption and title, show before saving, `integrationSchedulePostTool`, then check with `listScheduledPosts`.

## Exact input of `assembleVideoTool`

- `clips`: the parts, in the order they play. Each one has `id` (from `mediaListTool`) or `path` (the file's address in the library), and optionally `start` and `end` in seconds and `caption`, one line of text shown on that part.
- `output`: `vertical`, `horizontal` or `square`. Leave it out to keep the shape of the first clip.
- `fit`: `cover` fills the frame and crops what does not fit (the default); `contain` shows the whole picture with bars.
- `endCard`: leave it out for no end card. `{}` shows the logo alone and needs a logo in the Brand Kit. `{ "text": "example.com" }` adds a line; `seconds` sets how long it stays (1.5 to 5).
- The answer has `status`, the video's `seconds` and `output`, and a `message` to pass on. A refusal says what to change, for example that a clip is shorter than the part asked for. Fix that with the user and call the tool again.
- Only clips in this workspace's media library can be used.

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
