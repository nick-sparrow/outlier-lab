# Privacy

Outlier Lab is **local**. It has no server and no account, and nothing about you is collected by its author. Your research, saved outliers, ideas, scripts, notes and channel data stay on your computer and belong to you: back them up, move them or delete them whenever you like (**Settings → Storage & data**).

The only time your work leaves your computer is when you click an AI button, and then it goes straight to the AI provider you picked. With Local AI, even that stays on your computer.

## What's stored, and where

Everything is stored in your browser's extension storage (`chrome.storage.local`) on your computer:

- your YouTube API key and AI keys
- saved outliers, their history, transcripts and heatmaps
- followed channels, keyword alerts, the radar feed
- rabbit holes, video webs, saved comments
- Idea board projects (including uploaded thumbnails) and AI results
- a temporary cache of API responses

Google sign-in tokens are kept **only in memory** (`chrome.storage.session`) and expire after an hour. Signing out revokes the token and deletes cached analytics.

The optional download companion runs on your computer: links you download go from the extension to it and from it to the video site, nowhere else.

Backups you download contain your data (including your AI provider choice and channel description) but **never** your API keys or sign-in tokens.

## What's sent where

| Destination | When | What |
| --- | --- | --- |
| `www.googleapis.com` (YouTube Data API) | Most features | Video, channel and playlist IDs and your API key |
| `www.youtube.com` | Keyword search, heatmaps, video webs | Normal page requests, as if you'd opened the page (with your YouTube cookies, so results match what you'd see) |
| `suggestqueries.google.com` | Keyword autocomplete | The keyword |
| `i.ytimg.com` | AI breakdowns and thumbnail critiques | Fetches public thumbnails to pass to your AI provider |
| `youtubeanalytics.googleapis.com`, `accounts.google.com`, `oauth2.googleapis.com` | Only if you sign in | Read-only analytics requests for your own channel |
| Local AI (Ollama, LM Studio…) on `localhost` | Only when you click an AI button | The same prompts, but they never leave your computer |
| Your AI provider (Gemini, OpenAI, Anthropic, OpenRouter, NanoGPT or the custom endpoint you entered) | Only when you click an AI button | The prompt: titles, stats, and where relevant transcripts, comments, your script, thumbnails and your channel description |

On YouTube pages, the extension reads the page you're viewing to add badges and the panel. A small script in the page keeps a copy of the caption file the video player downloads, so transcripts work; nothing else in the page is touched or sent anywhere.

## AI providers

AI requests go directly from your browser to the provider you connected, under that provider's terms. Free plans are often paid for with your data, so it's worth knowing which is which. Settings shows the same note under each provider.

| Provider | What happens to your prompts |
| --- | --- |
| Local AI (Ollama, LM Studio…) | Nothing leaves your computer. |
| Google Gemini, free tier | Google may use prompts and answers to improve its products, and human reviewers may read them ([Gemini API terms](https://ai.google.dev/terms), "Unpaid Services"). This doesn't apply once billing is on. |
| Google Gemini, paid | Not used to improve Google's products. |
| OpenRouter | Depends on the host behind each model. Some free models are allowed to log or train on prompts; you can limit hosts in OpenRouter's privacy settings ([OpenRouter docs](https://openrouter.ai/docs/guides/privacy/logging)). |
| NanoGPT | Routes each request to the host behind the model. Check the model's page for its logging and training policy. |
| Custom endpoint | Whatever the host you entered does with it; Outlier Lab has no say. |
| OpenAI, Anthropic | Both say they don't train on API requests by default. |

Terms change, so check the provider's current terms for anything sensitive. For unpublished scripts and ideas you'd rather keep to yourself, a paid key or Local AI is the safe choice.

## Permissions

| Permission | Why |
| --- | --- |
| `storage`, `unlimitedStorage` | Save your data locally |
| `alarms` | Daily tracking and the radar |
| `identity` | Google sign-in (only if you use it) |
| YouTube and Google API hosts | Read public YouTube data and, if signed in, your analytics |
| AI provider hosts (optional) | Requested only when you connect that provider (`localhost` for Local AI, the exact host you enter for a custom provider) |
| `declarativeNetRequestWithHostAccess` | Removes the browser's Origin header from the extension's own requests to `localhost`, so Ollama accepts them. It has no effect until you allow `localhost` for Local AI, and never touches other sites. |
| `scripting` | After an install or update, adds Outlier Lab's badges and video panel to YouTube tabs that were already open, so you don't have to reload them. Only on youtube.com. |
