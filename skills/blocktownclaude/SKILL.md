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
Copy `episodes/example.json` (series) , `episodes/history-example.json` or `episodes/ww1-example.json` (history, clean captions,
event props) to `episodes/<slug>.json` and edit. Full field reference:
`references/episode-schema.md`. Direction rules: `references/style-bible.md`. In short:
- `cast`: 2-5 characters, each with one strong silhouette cue (hat, hair, outfit color).
- Two people in one shot: leave `camera.target` out (auto two-shot). Show events with the `tank`,
  `wave`, `fire`, `crowd` props, not stacks of crates.
- per scene: `text` (VO for this shot), `set`, `time`, `camera {shot, move, target}`, `actors`
  (`expression`, `pose`, `item`, `talking`), optional `props`, `overlay`, `sfx`, `highlight`.
- Alternate wide -> medium -> close; every 3-5 shots a reaction close-up; vary moves.
- Put the scene's key noun/number in `highlight` (painted in the accent color).
- Light each beat: `time: "sunset"` for turns, `weather: "storm"` for disasters (lightning +
  thunder), `rain` for grief. Pick `meta.music` by mood (`war`, `mystery`, `suspense`, `comedy`).
  Kevin MacLeod music needs the credit line in the caption; tell the user.
- Move the camera with the story: when the line names a detail ("the license plate read..."),
  dolly onto it: `camera: { shot: "close", move: "dollyIn", target: "prop:0:plate" }` (car details:
  plate, headlamp, wheel, driver, rear, hood, windscreen, flag). `arc` circles while closing in,
  `crane` rises and looks down (reveals, aftermath). Focus follows the target.
- Real objects must look like the real thing: look up reference photos first (Wikimedia Commons),
  then check free models (poly.pizza CC0/CC-BY, Sketchfab CC) before building one. The bundled
  `car` is the actual 1910 Gräf & Stift from Sarajevo; keep one design + color per reel. People
  placed inside a car's footprint are seated automatically.
- Vehicles that are travelling must move: `"drive": 1.2` (units/s) on the car, `"brake": true` to
  roll to a stop. Riders move with it and the camera follows. Wheels turn only when the car moves;
  a parked car (no `drive`) never spins its wheels.
- Sound every action: `sfx` per shot (engine, gunshot, explosion, thunder, crowd, heartbeat,
  typewriter, applause, hooves, camera, footsteps, door, clang, ...) and `ambience: "crowd"`.
- Make ~30-50% of shots **3D inserts with no characters** (the thing itself: a car, cannon,
  biplanes, a calendar, glowing tubes, a fire) - that is what makes the best reference feel like a
  3D film. Prefer `dusk`/`night` for drama: lights glow (bloom), backgrounds blur (depth of field),
  embers/dust float. The 3D finish is on by default (`meta.fx`).

Then lint it:
```bash
npm run validate -- episodes/<slug>.json
```
Fix every ERROR. Treat warnings as craft notes from the reference analysis.

### 4. Voice + timing (house voice: ElevenLabs "Alex")
Every BlockTown reel uses the same narrator so the channel sounds consistent: ElevenLabs
**"Alex - YouTube Narrator & Storyteller"**, voice_id `sCu4YJz4SIkvqnpzbD70` (expressive American
male storyteller, matched to the best reference reel). Use another voice only if the user asks.

- **ElevenLabs connector (MCP) available** (preferred in Claude): generate the whole script in
  one take with `voice_id: sCu4YJz4SIkvqnpzbD70`, `model_id: eleven_v4`. Join the scene texts in
  order; add a few audio tags where the mood turns (`[dramatically]`, `[excited]`, `[shouting]`
  before quoted lines, `[softly]` for deaths/losses, `[curious]` before the twist). Write numbers as
  they should be spoken ("one-one-one"). Download the take you like, then:
  ```bash
  npm run narrate -- episodes/<slug>.json --engine=import --audio=public/audio/vo/<take>.mp3
  ```
  Import tightens long pauses, speeds the take up to ~3.7 words/s (pitch kept) and times every
  word with faster-whisper (via `uv`), so cuts land exactly.
- **ELEVENLABS_API_KEY set**: `npm run narrate -- episodes/<slug>.json` (uses Alex by default).
- **Neither**: macOS `say` / espeak fallback (robotic; fine for drafts), or `--engine=none`.
See `references/audio-and-voice.md` for details and own recordings.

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
A 60 s reel takes about 5 minutes with the full 3D finish. Use `--scale=0.5` for a fast draft,
`--frames=0-120` for a range.

### 7. Find the flaws (mandatory after EVERY render)
```bash
npm run review -- episodes/<slug>.json      # -> out/<slug>-review/sheet-*.jpg + REVIEW.md
```
It reads the final MP4 and flags black/blank/frozen shots, cuts with no visual change, shots too
short or too long, clipping, quiet or loud mixes, silent gaps, narration past the end, and
continuity slips (the car changing color or plate). Then OPEN EVERY SHEET and go through the
checklist in REVIEW.md shot by shot: cut-off heads and objects, captions on faces, things
intersecting (people standing inside cars, props sunk in the ground), an object that looks
different between shots, wrong or unreadable text, a detail the line mentions that the camera
does not show. Also scrub motion: pull 8 consecutive frames from a few shots (windows, wheels, moving cars) and
look for flicker, popping or things moving with no reason. Fix, render, review again, and repeat
until a full pass finds nothing. Never deliver a render you have not reviewed. Report what you
fixed and anything left.

### 8. Deliver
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
- Sets are procedural (textured, detailed); for a specific landmark or vehicle, build it from
  reference photos in code like `Car.tsx`.
- Local `say`/`espeak` voices sound robotic next to ElevenLabs; timing is still exact per scene.
