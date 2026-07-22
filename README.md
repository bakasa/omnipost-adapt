# omnipost-adapt

AI-powered content adaptation for TikTok, YouTube Shorts, and Instagram Reels.

**One brief → platform-native captions, titles, and hashtags.**

```bash
npx omnipost-adapt --brief "Quick creamy garlic pasta recipe" --title "5-Min Garlic Pasta"
```

## Why

Writing platform-native captions for every social network is tedious. `omnipost-adapt` uses Google Gemini to generate authentic, platform-optimized content from a single brief — TikTok hooks, YouTube SEO titles, Instagram community captions, and relevant hashtags for all three.

No OAuth. No SDK. No web app. A single CLI command.

## Install

```bash
npm install -g omnipost-adapt
# or use directly:
npx omnipost-adapt --help
```

## Usage

```bash
# Set your Gemini API key
export GEMINI_API_KEY="your_key_here"

# Basic usage (all platforms)
npx omnipost-adapt --brief "Quick tip on Tailwind CSS grid for responsive dashboards" --title "Tailwind Grid Hack"

# Specific platforms
npx omnipost-adapt -b "Valorant Bronze to Gold tips" -p tiktok,youtube

# Pretty-print mode
npx omnipost-adapt -b "Creamy garlic pasta recipe" -P
```

### Options

| Flag | Short | Description |
|------|-------|-------------|
| `--brief` | `-b` | Brief description of your video content (required) |
| `--title` | `-t` | Video title (optional, auto-generated if omitted) |
| `--platforms` | `-p` | Platforms: `tiktok,youtube,instagram` (default: all 3) |
| `--pretty` | `-P` | Human-readable output instead of JSON |
| `--help` | `-h` | Show help |

## Output

By default, outputs JSON:

```json
[
  {
    "platform": "tiktok",
    "caption": "Stop fighting CSS grids! 🛑 ...",
    "hashtags": "#webdev #css #tailwindcss #frontend #codingtips"
  },
  {
    "platform": "youtube",
    "title": "Responsive Dashboards with Tailwind Grid",
    "caption": "The RIGHT way to build responsive dashboards...",
    "hashtags": "#tailwindcss #webdevelopment #cssgrid #frontend"
  },
  {
    "platform": "instagram",
    "caption": "CSS Grid hack that saves me hours every week ⚡...",
    "hashtags": "#css #webdev #tailwindcss #coding #programming"
  }
]
```

## API (programmatic use)

```typescript
import { initAI, adaptContent } from 'omnipost-adapt'

initAI(process.env.GEMINI_API_KEY!)

const adaptations = await adaptContent('Your brief', 'Optional title', ['tiktok', 'youtube', 'instagram'])
```

## License

MIT
