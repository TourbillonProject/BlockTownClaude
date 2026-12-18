# QA checklist (run on the stills, then on the final MP4)

## Story
- [ ] Hook is <= 12 words and understandable with sound off (caption + image).
- [ ] Every shot shows what its words say (no generic filler shots).
- [ ] There is a turn ("But..." / "You see,...") and a payoff line.
- [ ] Ending loops or lands a twist; CTA word is one easy word.
- [ ] History: facts checked; legends flagged; `DRAMATIZATION` tag if reenacted.

## Picture (stills)
- [ ] Every scene has a readable subject; no empty or black frames.
- [ ] Close-ups: face in the upper half, caption under the chin (not over the eyes).
- [ ] Nobody important cut off by the frame edge or hidden behind a prop/building.
- [ ] Captions are 1-2 words and never collide with overlays, HUD or end card.
- [ ] At least 3 different sets or times of day; shot sizes vary.
- [ ] Expressions match the line (shocked on reveals, smug on schemes...).
- [ ] Overlay/sign text spelled correctly and fully visible.

## Final MP4
- [ ] 1080x1920, 30 fps, H.264, has an audio stream.
- [ ] Duration matches the narration (+~0.6 s tail); no silent tail.
- [ ] Voice clearly above music; SFX not louder than the voice.
- [ ] Sample 6-10 frames across the video and look at them.

Quick commands (any full ffmpeg; Remotion bundles a minimal one as `npx remotion ffprobe`):
```bash
npx remotion ffprobe out/<slug>.mp4
ffmpeg -i out/<slug>.mp4 -vf "fps=1,scale=216:-1,tile=8x4" -frames:v 1 out/<slug>-sheet.jpg
```
