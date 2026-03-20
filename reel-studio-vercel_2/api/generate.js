export default async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'API key not configured' });

  const { type, params } = req.body;
  if (!type) return res.status(400).json({ error: 'Missing type' });

  let systemPrompt, userPrompt;

  if (type === 'caption') {
    const { niche, topic, tone, language } = params;
    systemPrompt = `You are a viral Indian Instagram Reels caption expert. You write captions for Gen Z Indian creators targeting Instagram Reels and YouTube Shorts. You are an expert in Hinglish (Hindi + English mix) and Indian pop culture. Always respond in valid JSON.`;
    userPrompt = `Generate a viral Instagram Reel caption for an Indian creator.

Niche: ${niche}
Topic: ${topic || 'general content in this niche'}
Tone: ${tone}
Language: ${language}

Return JSON with these fields:
{
  "caption": "the full caption text (2-4 lines, include CTA like 'save this' or 'tag someone')",
  "hashtags": "8-12 relevant hashtags as a string (mix of niche-specific + India-specific)",
  "audio": "recommended trending audio suggestion for this type of content",
  "seo_keywords": "5-6 SEO keywords for discoverability",
  "best_time": "best posting time in IST with reason",
  "tips": "3 specific tips to maximize engagement for this exact content"
}

Make it feel authentic to Indian Gen Z creators. ${language.includes('Hindi') || language.includes('Hinglish') ? 'Use Hinglish (Hindi + English mix) in the caption.' : 'Write in English but keep an Indian cultural vibe.'}`;
  } else if (type === 'script') {
    const { niche, format, city } = params;
    systemPrompt = `You are a top-tier Indian Instagram Reels script writer. You create viral reel scripts for Gen Z Indian creators. You know Indian culture, trending formats, Hinglish, and what performs well on Instagram Reels in India. Always respond in valid JSON.`;
    userPrompt = `Write a complete viral Instagram Reel script.

Niche: ${niche}
Format: ${format}
Target City/Region: ${city || 'All India'}

Return JSON with these fields:
{
  "hook": "the first 3-second hook text (must stop scrolling — bold, emotional, or curiosity-driven)",
  "script": "full shot-by-shot script with visual directions (Open: ... | Cut 1: ... | Cut 2: ... | Close: ...)",
  "caption": "ready-to-paste caption with CTA",
  "hashtags": "8-12 hashtags",
  "seo_keywords": "5-6 SEO keywords",
  "best_time": "optimal posting time in IST",
  "est_views": "estimated views range (e.g. 50K–500K)",
  "pro_tips": "3 pro tips specific to this niche and format"
}

${city && city !== 'All India' ? `Include a local reference to ${city} to boost regional resonance.` : ''}
Make it feel authentic, not generic. Use Hinglish where natural.`;
  } else if (type === 'virality') {
    const { idea, hook, audio, india } = params;
    systemPrompt = `You are an Instagram Reels algorithm expert specializing in the Indian market. You analyze reel concepts and predict their viral potential. You give brutally honest, actionable feedback. Always respond in valid JSON.`;
    userPrompt = `Analyze this Instagram Reel concept for viral potential in India:

Reel Idea: ${idea}
Has strong hook in first 3 sec: ${hook}
Has trending audio: ${audio}
Has India/desi angle: ${india}

Return JSON with these fields:
{
  "score": <number 10-98>,
  "label": "HIGH VIRALITY" or "MODERATE" or "LOW" or "NEEDS WORK",
  "summary": "1-2 sentence overall assessment",
  "hook_score": <number 0-100>,
  "audio_score": <number 0-100>,
  "india_score": <number 0-100>,
  "originality_score": <number 0-100>,
  "improvements": [
    {"icon": "emoji", "tip": "specific actionable improvement"},
    {"icon": "emoji", "tip": "specific actionable improvement"},
    {"icon": "emoji", "tip": "specific actionable improvement"}
  ],
  "predicted_views": "estimated views range",
  "best_time": "optimal posting time in IST"
}

Be specific and actionable. Reference Indian trends and audience behavior.`;
  } else {
    return res.status(400).json({ error: 'Unknown type' });
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.85,
        max_tokens: 1200,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      return res.status(response.status).json({ error: `OpenAI error: ${err}` });
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    // Parse JSON from response (handle markdown code blocks)
    let parsed;
    try {
      const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      parsed = JSON.parse(cleaned);
    } catch {
      return res.status(500).json({ error: 'Failed to parse AI response', raw: content });
    }

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
