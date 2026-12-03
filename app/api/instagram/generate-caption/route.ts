import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      category = 'bridal',
      customCategoryName = '',
      language = 'hinglish',
      clientName = '',
      specialOffer = '',
      customNotes = '',
      location = 'Katargam, Surat',
      postFormat = 'reel',
      hookStyle = 'auto',
      hashtagMode = 'focused',
      salonName = 'Shree Beauty Studio',
      phone = '9824183769',
      address = '22, Radhika Society, Opp. Cancer Hospital, Katargam, Surat, Gujarat 395004',
      vibe = '',
      randomSeed = Date.now(),
    } = body;

    const groqKey = process.env.GROQ_API_KEY || '';
    const nvidiaKey = process.env.NVIDIA_NIM_API_KEY || '';

    const effectiveCategory = category === 'custom' && customCategoryName?.trim()
      ? customCategoryName.trim()
      : category;
    const namePrompt = clientName?.trim() ? `Client/Bride Name: "${clientName.trim()}"` : 'Real Studio Client / Bride makeover';
    const offerPrompt = specialOffer?.trim() ? `Special Promo/Offer: "${specialOffer.trim()}"` : 'No discount promo (highlight luxury quality)';
    const notesPrompt = customNotes?.trim() ? `Extra styling/skin prep note: "${customNotes.trim()}"` : '';

    const hookGuidance: Record<string, string> = {
      problem: 'Use a Problem-Solving hook (e.g. humid wedding sweatproof / zero-cakey skin finish).',
      pov: 'Use an emotional POV first-person hook (e.g. POV: Stepping into mandap with zero-filter glass skin).',
      myth: 'Use a Myth-Busting beauty hook (e.g. Stop asking for heavy layers — why lightweight skin finish wins).',
      reveal: 'Use a Dramatic Before/After Transformation reveal hook.',
      testimonial: 'Use a 5-star real bride experience / trust-building hook.',
      auto: 'Pick a high-retention pattern-interrupt Instagram hook tailored to Surat brides.',
    };

    const hashtagRule = hashtagMode === 'focused'
      ? 'Strictly 4 to 5 focused high-intent local SEO + niche hashtags (e.g. #SuratBridalMakeup #KatargamSalon #GujaratiBride #HDAirbrushMakeup #ShreeBeautyStudio) — per 2026 Instagram SEO best practices.'
      : '15 to 20 high-reach Surat bridal, beauty & trending hashtags.';

    const formatRule = postFormat === 'reel'
      ? 'Keep top 2 lines punchy for Reels preview truncation, strong save/share CTA.'
      : postFormat === 'story'
        ? 'Keep caption super crisp for direct Story sticker subtitle + quick WhatsApp DM inquiry.'
        : 'Write a detailed educational/trust-building Carousel/Feed caption rich with searchable local SEO keywords.';

    const systemPrompt = `You are a viral beauty & bridal Instagram copywriter for "${salonName}" in ${location || 'Katargam, Surat'}.
Write a 100% UNIQUE, non-repeating, conversion-focused Instagram caption.
Language: ${language === 'gujarati' ? 'Pure Gujarati (ગુજરાતી)' : language === 'hinglish' ? 'Natural Hinglish (Hindi/English blend)' : 'Luxury Editorial English'}.
Post Format: ${postFormat.toUpperCase()} — ${formatRule}
Hook Strategy: ${hookGuidance[hookStyle] || hookGuidance.auto}

Structure:
1. Magnetic Opening Hook line (max ~110 chars so it shows above "...more").
2. Natural keyword-rich transformation / skin-prep / artistry story (naturally weaving local keywords like "${location}", bridal makeup in Surat, HD waterproof glam).
3. Offer / Custom Note (if provided).
4. Engaging Call-To-Action driving Saves, Shares, or Comments (e.g. "Comment 'BRIDAL' for dates & packages" or "Save for your moodboard").
5. Booking footer: Studio address (${address}), WhatsApp (${phone}), Booking Link (https://shreebeauty.studio/book).
6. Hashtag block at the very end: ${hashtagRule}
Return ONLY the raw caption text without markdown fences or intro commentary.`;

    const userPrompt = `Category/Occasion: ${effectiveCategory}
${namePrompt}
${offerPrompt}
Location: ${location}
${notesPrompt}
Style Vibe: ${vibe || 'Luxury Indian Bridal & Beauty Studio'} | Variation Seed: ${randomSeed}`;

    // 1. Try NVIDIA NIM
    if (nvidiaKey && !nvidiaKey.startsWith('PASTE_')) {
      try {
        const res = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${nvidiaKey}`,
          },
          body: JSON.stringify({
            model: 'meta/llama-3.2-11b-vision-instruct',
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            temperature: 0.9,
            max_tokens: 650,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          const text = data?.choices?.[0]?.message?.content?.trim();
          if (text) {
            return NextResponse.json({
              success: true,
              caption: text.replace(/^```[a-z]*\n|```$/g, '').trim(),
              provider: 'NVIDIA NIM Llama-3.2',
            });
          }
        }
      } catch (err: any) {
        console.error('NVIDIA fetch error:', err);
      }
    }

    // 2. Try Groq
    if (groqKey && !groqKey.startsWith('PASTE_')) {
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${groqKey}`,
          },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
            temperature: 0.9,
            max_tokens: 650,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          const text = data?.choices?.[0]?.message?.content?.trim();
          if (text) {
            return NextResponse.json({
              success: true,
              caption: text.replace(/^```[a-z]*\n|```$/g, '').trim(),
              provider: 'Groq Llama-3.3',
            });
          }
        }
      } catch (err: any) {
        console.error('Groq fetch error:', err);
      }
    }

    return NextResponse.json({ success: false, error: 'AI provider not configured — used Studio Smart Generator' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
