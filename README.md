# BlockTownClaude

A Claude Code skill that makes **vertical story reels** in the "BlockTown" style: flat 2D
round-head cutout characters acting inside a warm 3D toy-town, fast narration, 1-2 word
captions, a music bed and SFX - **rendered entirely in code** (Remotion + three.js). The 3D sets
get a cinematic finish (bloom on every light, depth of field, floating particles) while the
characters stay flat 2D, and every reel uses one ElevenLabs house narrator ("Alex"). No After
Effects, no Blender, no paid assets.

Tell Claude *"make a 45-second BlockTown reel about how the Great Molasses Flood happened"* and it
writes the script with proven hook/story formulas, directs every shot in an episode JSON,
generates the voice and word timing, checks stills, and renders a 1080x1920 MP4.

## What it was built from
Five viral reels were analyzed frame by frame (scene cuts, captions, color, camera, characters,
transcripts, loudness). The findings are in
[`skills/blocktownclaude/references/sample-breakdowns.md`](skills/blocktownclaude/references/sample-breakdowns.md):
3.5-4 spoken words per second, a new shot every ~2 s, 1-2 word captions with a highlighted
keyword, constant music bed, hooks in under 3 s, endings that loop into the hook.
No footage, characters or audio from those reels is included.

## Install

**Option A - Claude Code plugin (recommended)**
```
/plugin marketplace add TourbillonProject/BlockTownClaude
/plugin install blocktownclaude@blocktownclaude
```

**Option B - plain skill folder**
```bash
git clone https://github.com/TourbillonProject/BlockTownClaude.git
cd BlockTownClaude && bash install.sh          # -> ~/.claude/skills/blocktownclaude
# or: bash install.sh --project               # -> ./.claude/skills/blocktownclaude
```
Restart Claude Code. Requirements: **Node.js 18+**. Voice: the ElevenLabs connector in Claude or
`ELEVENLABS_API_KEY` (house voice "Alex"); `uv` for exact word sync of imported takes. Without
ElevenLabs, macOS `say` / Linux `espeak-ng` is used for drafts.

## Use
Just ask, or type `/blocktownclaude`:
- "Make a BlockTown history reel about the soldier who kept fighting until 1974."
- "Explain why planes fly in a V... no, why airplane windows are round, as a BlockTown comedy."
- "Start a BlockTown series: in my town, smiles are money. Episode 1."

What Claude runs under the hood (you can run it yourself too):
```bash
bash ~/.claude/skills/blocktownclaude/scripts/create-project.sh my-reel && cd my-reel
cp episodes/example.json episodes/my-ep.json   # edit: cast + scenes
npm run validate -- episodes/my-ep.json         # format lint (pacing, hook, shots...)
npm run narrate  -- episodes/my-ep.json         # voice + per-word timing
npm run stills   -- episodes/my-ep.json         # one frame per scene to review
npm run render   -- episodes/my-ep.json         # -> out/my-ep.mp4
npm run studio                                  # live preview / scrubbing
```

## What's inside
```
skills/blocktownclaude/
  SKILL.md                    the workflow Claude follows
  references/                 style bible, story formulas, schema, audio, QA, extending
  scripts/create-project.sh   scaffolds a video project from the template
  template/                   Remotion + three.js project
    src/scene/drawCharacter.ts  procedural 2D characters (10 expressions, 8 poses, hats, hair, items)
    src/scene/Sets.tsx          8 procedural 3D sets x 3 times of day (incl. WWI trench)
    src/scene/Car.tsx           1910 Gräf & Stift (the Sarajevo car), built from reference photos
    src/scene/Effects.tsx       bloom, depth of field, particles (the "3D render" look)
    src/scene/World.tsx         camera language (shots, push/pull/pan/orbit/whip/shake)
    src/ui/Overlays.tsx         word-synced captions, equations, HUD, CTA end card, grade
    scripts/                    narrate, validate, stills, render, make-audio (synth music + SFX)
```

## Known limits
- Characters are 2D billboards (no walk cycles); motion comes from cuts, entrances and camera.
- Sets are procedural low-poly; specific landmarks must be built from primitives.
- Local TTS voices sound robotic; use ElevenLabs or your own recording for publishing.

## License
MIT. Rendered videos are yours. Generated music/SFX are synthesized by the included script and
free to use.
