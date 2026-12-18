---
name: blocktownclaude
description: Make vertical (9:16) "BlockTown" story reels - flat 2D round-head cutout characters acting inside a 3D toy-town, fast word-by-word captions, punchy voice-over, music bed and SFX - rendered fully in code with Remotion + three.js. Use when the user asks for a BlockTown video, an animated story reel / Short / TikTok in this 2D-characters-in-3D style, a "history in 60 seconds" or "why does X" explainer cartoon, an episodic "In my town..." series, or says /blocktownclaude.
---

# BlockTownClaude

Turns a topic into a finished 1080x1920 MP4 in the style distilled from five viral reference reels
(see `references/sample-breakdowns.md`): **flat 2D cutout characters (big round off-white heads,
thick ink outline, stick limbs) placed inside warm, toy-like 3D sets**, cut every ~2 s, driven by a
fast narrator (3.5-4 words/s), with 1-2 word captions and an ending that loops back into the hook.

Everything is code: `template/` is a Remotion project. You write one **episode JSON**; scripts do
voice, timing, QA stills and the render. No paid tools are required (ElevenLabs is optional).

## Workflow (follow in order)

### 1. Set up a project (once per video folder)
```bash
bash <skill-dir>/scripts/create-project.sh <target-folder>
```
Copies the template, runs `npm install` and `npm run setup` (synthesizes royalty-free music + SFX).
Needs Node 18+. First render downloads Chrome Headless Shell (~140 MB) automatically.
`<skill-dir>` is the folder containing this SKILL.md.

### 2. Pick the format and write the script (the most important step)
Read `references/story-formulas.md` and choose one:
- **history** - "true story" micro-documentary (reference #4, #5; the strongest performer)
- **explainer** - "why does X work" told as a tiny comedy with characters (reference #2, #3)
- **series** - episodic world-rule premise + viewer interaction, "Day N" HUD (reference #1)

Rules that matter most:
- Hook lands in <= 3 s / <= 12 words, built on a paradox, stakes or an absurd image.
- Narration is the spine. Write it first as plain text: ~70-75 words per 20 s with ElevenLabs,
  ~65 with local `say` (it reads slower). Read it aloud.
- One idea per shot, 4-9 words per scene, roughly 2 s each. 10-40 scenes.
- Use "You see," / "But here's the strangest part." to turn from story into mechanism.
- End with a payoff line that can loop into line 1 (series: end on "Because...").
- History content: keep facts accurate, flag dramatized parts (`meta.tag: "DRAMATIZATION"`).
- Never copy another creator's characters, catchphrases or exact premises - make your own.

### 3. Write the episode JSON
Copy `episodes/example.json` (series) or `episodes/history-example.json` (history, clean captions,
event props) to `episodes/<slug>.json` and edit. Full field reference:
`references/episode-schema.md`. Direction rules: `references/style-bible.md`. In short:
- `cast`: 2-5 characters, each with one strong silhouette cue (hat, hair, outfit color).
- Two people in one shot: leave `camera.target` out (auto two-shot). Show events with the `tank`,
  `wave`, `fire`, `crowd` props, not stacks of crates.
- per scene: `text` (VO for this shot), `set`, `time`, `camera {shot, move, target}`, `actors`
  (`expression`, `pose`, `item`, `talking`), optional `props`, `overlay`, `sfx`, `highlight`.
- Alternate wide -> medium -> close; every 3-5 shots a reaction close-up; vary moves.
- Put the scene's key noun/number in `highlight` (painted in the accent color).

Then lint it:
```bash
npm run validate -- episodes/<slug>.json
```
Fix every ERROR. Treat warnings as craft notes from the reference analysis.

### 4. Voice + timing
```bash
npm run narrate -- episodes/<slug>.json                 # auto: ElevenLabs if ELEVENLABS_API_KEY, else macOS `say`, else espeak, else silent
npm run narrate -- episodes/<slug>.json --engine=elevenlabs --voice=<voice_id>
```
This writes the audio to `public/audio/vo/` and real word timings into the JSON (scene cuts land
on the words). If the user has their own recording, see `references/audio-and-voice.md`.
If the ElevenLabs MCP connector is available instead of an API key, generate the speech there,
save it as `public/audio/vo/<slug>.mp3`, set `meta.voice`, and run narrate with `--engine=none`
(estimated timing) - mention to the user that sync is approximate in that case.

### 5. Look before you render (mandatory)
```bash
npm run stills -- episodes/<slug>.json
```
Validates first, then renders one frame per scene to `out/<slug>-stills/` (plus
`contact-sheet.jpg` when a system ffmpeg exists). **Open and inspect the images.** Check against `references/qa-checklist.md`:
faces readable, captions not covering the face in close-ups, nobody cut off, sets varied, overlays
legible. Fix the JSON and re-run until clean.

### 6. Render
```bash
npm run render -- episodes/<slug>.json      # -> out/<slug>.mp4  (H.264, 1080x1920, 30 fps)
```
A 60 s reel takes a few minutes. Use `--scale=0.5` for a fast draft, `--frames=0-120` for a range.
Afterwards, sample frames from the MP4 and check audio is present and the length matches.

### 7. Deliver
The CTA end card (if any) plays after the last word, holding the final shot.

Give the user the MP4 path, the final script, and a suggested caption + 3-5 hashtags + a comment
prompt (see the CTA section of `references/story-formulas.md`).

## Extending
- New set / prop / pose / hat: `references/extending.md` (where each lives in `template/src`).
- Live preview of your episode: `npx remotion studio --props=episodes/<slug>.json`
  (plain `npm run studio` shows the bundled example).

## Known limits (tell the user when relevant)
- Characters are 2D billboards: they turn to face the camera; no walking cycles (use slide/drop
  entrances and cuts instead, as the references do).
- Sets are procedural low-poly; for a specific landmark, build it from primitives in `Sets.tsx`.
- Local `say`/`espeak` voices sound robotic next to ElevenLabs; timing is still exact per scene.
