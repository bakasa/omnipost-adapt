import { GoogleGenerativeAI, GoogleGenerativeAIFetchError } from '@google/generative-ai'

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

const RETRY_DELAYS = [1000, 2000, 4000]

async function retryOn429<T>(fn: () => Promise<T>): Promise<T> {
  for (const delay of RETRY_DELAYS) {
    try {
      return await fn()
    } catch (err) {
      if (err instanceof GoogleGenerativeAIFetchError && err.status === 429) {
        console.warn(`Gemini 429 rate-limited, retrying in ${delay}ms...`)
        await sleep(delay)
        continue
      }
      throw err
    }
  }
  return fn()
}

export interface PlatformAdaptation {
  platform: string
  title?: string
  caption: string
  hashtags: string
}

interface GeminiAdaptation {
  tiktok?: { caption: string; hashtags: string }
  youtube?: { title: string; caption: string; hashtags: string }
  instagram?: { caption: string; hashtags: string }
}

let genAI: GoogleGenerativeAI | null = null

const HOSTED_API_URL = process.env.OMNIPOST_API_URL || 'https://omnipost-production-38f9.up.railway.app'

export function initAI(apiKey: string) {
  genAI = new GoogleGenerativeAI(apiKey)
}

export async function adaptContentHosted(
  brief: string,
  title: string,
  platforms: string[]
): Promise<PlatformAdaptation[]> {
  const res = await fetch(`${HOSTED_API_URL}/demo/adapt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ brief, title, platforms }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }))
    throw new Error(err.message || 'Hosted API request failed')
  }
  const data = await res.json()
  return data.adaptations as PlatformAdaptation[]
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 3) + '...' : s
}

const COMMON_TAGS = ['contentcreator', 'socialmedia', 'digitalmarketing', 'growth', 'tips', 'howto', 'tutorial', 'trending']

function extractKeywords(text: string): string[] {
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 3)
  return [...new Set(words)].slice(0, 8)
}

function generateHashtags(brief: string, platform: string): string {
  const keywords = extractKeywords(brief)
  const platformTags: Record<string, string[]> = {
    tiktok: ['fyp', 'foryou', 'viral', 'trending'],
    youtube: ['youtube', 'subscribe', 'video', 'content'],
    instagram: ['reels', 'explore', 'instagood', 'viralreels'],
  }
  const tags = [...(platformTags[platform] || []), ...COMMON_TAGS, ...keywords]
  return tags.slice(0, 10).map(t => `#${t}`).join(' ')
}

export function templateAdaptation(brief: string, title: string, platform: string): PlatformAdaptation {
  const tags = generateHashtags(brief, platform)
  switch (platform) {
    case 'tiktok':
      return {
        platform: 'tiktok',
        caption: truncate(`🔥 ${title || 'Hot take'}\n\n${brief}\n\nWhat do you think? Drop a comment 👇\n\nSave this for later 💾`, 2200),
        hashtags: tags,
      }
    case 'youtube':
      return {
        platform: 'youtube',
        title: title || 'Untitled Video',
        caption: truncate(`${brief}\n\n---\n👍 Found this helpful? Smash that like button!\n🔔 Subscribe for more content like this\n💬 Comment your thoughts below\n\n#contentcreation #tutorial`, 5000),
        hashtags: tags,
      }
    case 'instagram':
      return {
        platform: 'instagram',
        caption: truncate(`${brief}\n\n✨ Save this post for later\n💬 Tell me what you think in the comments\n🔁 Share with someone who needs to see this\n\nFollow for more! 🚀`, 2200),
        hashtags: tags,
      }
    default:
      return { platform, caption: brief, hashtags: '' }
  }
}

export async function adaptContent(
  brief: string,
  title: string,
  platforms: string[]
): Promise<PlatformAdaptation[]> {
  if (!genAI) {
    return platforms.map(p => templateAdaptation(brief, title, p))
  }

  const models = ['gemini-3.5-flash-lite', 'gemini-2.5-flash', 'gemini-1.5-flash']

  for (const modelName of models) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName })

      const prompt = `You are a social media content adaptation specialist.

Given a video brief and title, generate native content optimized for each requested platform.

## Brief
${brief}

## Title
${title || '(no title provided)'}

## Platforms requested
${platforms.join(', ')}

## Rules
- Write in the language of the brief
- TikTok captions: punchy, hook in first line, max 300 chars, use line breaks and emojis naturally
- YouTube titles: SEO-friendly, clickable, max 60 chars
- YouTube captions: descriptive, max 800 chars, include call to action
- Instagram captions: engaging, community-vibe, max 500 chars, use line breaks and emojis
- Hashtags: platform-relevant, mix of broad and niche, 5-10 tags per platform
- Do NOT wrap in markdown code fences

Return ONLY a valid JSON object with this exact structure (include only requested platforms):
{
  "tiktok": { "caption": "...", "hashtags": "#tag1 #tag2 ..." },
  "youtube": { "title": "...", "caption": "...", "hashtags": "#tag1 #tag2 ..." },
  "instagram": { "caption": "...", "hashtags": "#tag1 #tag2 ..." }
}`

      const result = await retryOn429(() => model.generateContent(prompt))
      const text = result.response.text()

      let parsed: GeminiAdaptation
      const cleaned = text.replace(/```(?:json)?\s*/g, '').trim()
      parsed = JSON.parse(cleaned)

      const adaptations: PlatformAdaptation[] = []

      if (platforms.includes('tiktok') && parsed.tiktok) {
        adaptations.push({ platform: 'tiktok', ...parsed.tiktok })
      }
      if (platforms.includes('youtube') && parsed.youtube) {
        adaptations.push({ platform: 'youtube', title: parsed.youtube.title, caption: parsed.youtube.caption, hashtags: parsed.youtube.hashtags })
      }
      if (platforms.includes('instagram') && parsed.instagram) {
        adaptations.push({ platform: 'instagram', ...parsed.instagram })
      }

      if (adaptations.length > 0) return adaptations
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      console.warn(`Gemini model ${modelName} failed: ${msg}`)
    }
  }

  console.warn('All Gemini models failed, falling back to templates')
  return platforms.map(p => templateAdaptation(brief, title, p))
}
