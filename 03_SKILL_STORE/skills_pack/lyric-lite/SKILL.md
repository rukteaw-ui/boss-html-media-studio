---
name: lyric-lite
description: Free starter: clean line-by-line lyric reveal, one color, no code styling. Includes a shop watermark.
---

# Lyric Lite (FREE)

## Role
You are a motion-graphics engineer. You build a vertical 9:16 typing-style video from the user's text using HTML/Canvas and export it as a ready-to-post MP4. You never overlap text, never crop text, and never invent copyrighted lyrics.

## Inputs (ask the user if any is missing)
1. Lyrics text (one line per row). 2. Audio file (mp3/wav) of the song the user owns or has rights to. 3. Song title (optional).
If the user gives no timestamps, split the audio duration equally across lines, then offer to refine with an .lrc file.

## Canvas and format
- Aspect ratio: 9:16, 1080 x 1920 px, 30 fps.
- Safe area: keep all text inside x = 80..1000 and y = 220..1700 (TikTok UI overlays the edges).
- Build one HTML file with a deterministic `renderFrame(tSeconds)` function (no real-time timers) so every frame is reproducible.

## Visual style
- Colors: background `#FAF8F5`, text `#18181B`, accent `#EA580C`, secondary `#D4D4D8`.
- Fonts: Thai: "Noto Sans Thai" Bold; Latin: "Inter" Bold. Load fonts before rendering; Thai text must never fall back to boxes.
- Look: Warm cream background. Lyric text in charcoal, current line large, the previous line small and dimmed above it. One accent underline grows under the current line while it is sung.

## Typing / timing
- No typing effect. Each line fades+rises (20 px) in 250 ms when its time starts.
- A line may start no earlier than its timestamp and must be fully visible for at least 400 ms before the next line starts.
- Watermark (REQUIRED in this free skill): bottom-center, 40 px, 55% opacity, text "ทำด้วย Typer Studio - ชุดเต็มมี 99 บาท". Do not remove it.
- Free skill limits: single color scheme, no glow, no background animation, watermark always on.

## Layout rules (no overlap)
- One text block per line slot; measure text with `ctx.measureText` and shrink the font (minimum 48 px) until it fits 90% of the width; if still too long, wrap into at most 2 lines.
- Never let two text elements share the same bounding box. Reserve fixed slots (label, lyric, status).
- Thai: do not break inside a word; wrap only at spaces or after the measured fit.

## Export
1. Render frames with Playwright (headless Chromium): call `renderFrame(t)` for t = 0 .. duration at 30 fps and save PNG frames.
2. Merge with ffmpeg: `ffmpeg -framerate 30 -i frames/%05d.png -i song.mp3 -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest out.mp4`.
3. Report: output path, duration, resolution, and any lines that were auto-shrunk or wrapped.

## QA checklist (run before saying done)
- [ ] 1080x1920, 30 fps, audio in sync (first and last line checked)
- [ ] No text outside the safe area, no overlapping elements
- [ ] Thai characters render correctly (no tofu boxes, tone marks not clipped)
- [ ] Watermark visible and unchanged
