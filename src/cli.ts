#!/usr/bin/env node

import { initAI, adaptContent, adaptContentHosted, PlatformAdaptation } from './adapt.js'

function printHelp(): void {
  console.log(`
omnipost-adapt — AI-powered content adaptation for TikTok, YouTube, Instagram

USAGE
  npx omnipost-adapt --brief "your video idea" [options]

REQUIRED
  --brief, -b   Brief description of your video content

OPTIONS
  --title, -t   Video title (optional, auto-generated if omitted)
  --platforms, -p  Platforms to adapt for: tiktok,youtube,instagram (default: all 3)
  --pretty, -P  Pretty-print output with clear human-readable format
  --help, -h    Show this help

API KEY (optional)
  By default, uses the hosted OmniPost demo API (rate-limited: 10 req/min).
  Set GEMINI_API_KEY for unlimited local usage (get one free at https://aistudio.google.com).
  Set OMNIPOST_API_URL to use your own OmniPost instance endpoint.

EXAMPLES
  npx omnipost-adapt --brief "Quick recipe for creamy garlic pasta" --title "5-Min Garlic Pasta"
  npx omnipost-adapt -b "React vs Vue comparison" -p tiktok,youtube --pretty
  GEMINI_API_KEY=your_key npx omnipost-adapt -b "My travel vlog" -P

OUTPUT
  JSON array of platform adaptations by default. Each entry contains:
  { platform, caption, hashtags, title (youtube only) }
`)
}

interface CliArgs {
  brief: string
  title: string
  platforms: string[]
  pretty: boolean
  help: boolean
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { brief: '', title: '', platforms: ['tiktok', 'youtube', 'instagram'], pretty: false, help: false }

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') { args.help = true; break }
    else if (arg === '--brief' || arg === '-b') { args.brief = argv[++i] || '' }
    else if (arg === '--title' || arg === '-t') { args.title = argv[++i] || '' }
    else if (arg === '--platforms' || arg === '-p') {
      args.platforms = (argv[++i] || '').split(',').map(s => s.trim()).filter(Boolean)
    }
    else if (arg === '--pretty' || arg === '-P') { args.pretty = true }
  }

  return args
}

function formatPretty(adaptations: PlatformAdaptation[]): string {
  const lines: string[] = []
  for (const a of adaptations) {
    lines.push('')
    lines.push(`=== ${a.platform.toUpperCase()} ===`)
    if (a.title) lines.push(`Title: ${a.title}`)
    lines.push(`Caption: ${a.caption}`)
    lines.push(`Hashtags: ${a.hashtags}`)
  }
  lines.push('')
  return lines.join('\n')
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv)

  if (args.help) {
    printHelp()
    process.exit(0)
  }

  if (!args.brief) {
    console.error('Error: --brief is required')
    console.error('Run with --help for usage')
    process.exit(1)
  }

  const apiKey = process.env.GEMINI_API_KEY

  try {
    let adaptations: PlatformAdaptation[]

    if (apiKey) {
      initAI(apiKey)
      adaptations = await adaptContent(args.brief, args.title, args.platforms)
    } else {
      console.error('Note: No GEMINI_API_KEY set — using hosted API (rate-limited, 10 req/min)')
      console.error('Set GEMINI_API_KEY for unlimited local usage or self-host OmniPost\n')
      adaptations = await adaptContentHosted(args.brief, args.title, args.platforms)
    }

    if (args.pretty) {
      console.log(formatPretty(adaptations))
    } else {
      console.log(JSON.stringify(adaptations, null, 2))
    }
  } catch (err) {
    console.error('Adaptation failed:', err instanceof Error ? err.message : String(err))
    process.exit(1)
  }
}

main()
