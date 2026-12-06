# Outlier Lab documentation

Outlier Lab is a Chrome extension for YouTube creators. It finds outlier videos (videos that got far more views than their channel normally gets), helps you learn from the channels you follow, and walks your own videos from idea to published, with optional AI help.

These pages are also on the website: **[spiritpaper.site/outlier-lab](https://spiritpaper.site/outlier-lab/)**.

## Start here

- **[Getting started](getting-started.md)**: install the extension, add your YouTube API key, and optionally connect AI and Google sign-in.

## Guides (how to do things)

| Guide | What it covers |
| --- | --- |
| [Finding outliers on YouTube](guides/finding-outliers.md) | Thumbnail badges, the video panel, channel analysis, saving outliers |
| [Keyword explorer](guides/keyword-explorer.md) | Rabbit holes: dig from a broad keyword into specific sub-topics |
| [Video web](guides/video-web.md) | Map the videos YouTube suggests around any video |
| [Channels you follow](guides/channels.md) | Following, Compare, Radar, keyword alerts, Content gaps |
| [Idea board and projects](guides/idea-board.md) | Plan, script, film, publish and track your own videos |
| [Scripts, hooks and titles](guides/scripts-and-titles.md) | Transcripts, Script analyzer, Hook library, Title lab, Audience questions |
| [My channel](guides/my-channel.md) | Google sign-in, your retention curves, analytics, comparison with competitors |
| [AI assistant](guides/ai-assistant.md) | Connecting Gemini, OpenAI, Claude, OpenRouter, NanoGPT or a custom endpoint, and every AI feature |
| [Local AI](guides/local-ai.md) | Run AI on your own computer with Ollama or LM Studio: what to install, which model |
| [Data and storage](guides/data-and-storage.md) | Tracking, CSV exports, cleanup, backup and restore |
| [Audience lab](guides/audience-lab.md) | Avatars of your real audience, for test screenings |
| [Lab notebook](guides/lab-notebook.md) | Your notes, lessons and experiments, recalled while you write |
| [Video downloads](guides/video-downloads.md) | The optional companion app: save videos, audio and clips |

## Reading your data

| Page | The question it answers |
| --- | --- |
| [Reading an outlier score](data/outliers.md) | Is this video really an outlier, and what can I learn from it? |
| [Why a video worked (or didn't)](data/diagnose-a-video.md) | Was it the idea, the packaging or the video itself? |
| [Reading retention curves](data/retention.md) | Where do viewers leave, and why? |
| [Is the channel growing?](data/growth.md) | Is this a trend or one bad month? |

## How YouTube works

What YouTube has said publicly about how it recommends videos, next to what experienced creators have found, with sources.

| Page | What it covers |
| --- | --- |
| [How recommendations work](youtube/recommendations.md) | Home, Suggested, Search and Shorts, and what YouTube looks at |
| [Ideas, titles and thumbnails](youtube/packaging.md) | Getting the click without clickbait |
| [Hooks and keeping viewers](youtube/hooks-and-retention.md) | The opening, the middle and the end |
| [Shorts](youtube/shorts.md) | How Shorts differ, and turning Shorts viewers into long-form viewers |
| [Myths](youtube/myths.md) | Posting times, deleting videos, Shorts hurting your channel, and more |

## Reference

- **[How the numbers are calculated](reference/metrics.md)**: outlier score, opportunity, trend, hit rate, content-gap lift, hook signals, and more
- **[API quota and caching](reference/quota.md)**: what each action costs and how long data is kept
- **[Privacy](reference/privacy.md)**: what is stored, and what is sent where
- **[Troubleshooting](reference/troubleshooting.md)**: common errors and fixes

## For developers

- **[Architecture](development/architecture.md)**: how the extension is put together, messages, storage keys
- **[Testing and contributing](development/testing.md)**: running the tests, adding a feature
- **[Releasing](development/releasing.md)**: versioning, the release workflow and the zip
