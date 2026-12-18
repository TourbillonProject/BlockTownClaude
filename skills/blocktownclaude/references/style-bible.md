# Style bible (direction rules)

## Characters (2D cutouts)
- Built-in renderer: `template/src/scene/drawCharacter.ts`. Configure per character in `cast`.
- One identity cue per character so they read at thumbnail size: hat, hair, outfit color,
  mustache/glasses, `bling` (rich), `height` (kids 0.8-0.9, adults 1, big boss 1.1-1.2).
- Outfit colors: saturated mids. Hero warm (mustard `#F2C230`, orange `#F28C28`), rival cool or
  gold-flashy, authority navy `#1F3A6B`, workers orange `#E8772E`, soldiers olive `#5B6B3A`,
  18th-century coats teal `#1F6F6B` / navy `#2B3A6B`.
- Expressions are the acting. Use the strongest that fits: `shocked` for reveals, `smug` for
  schemers, `laugh` for villains, `worried` (sweat drop) for underdogs, `angry` for authority.
- `talking: true` on whoever speaks a quoted line (mouth flaps). Narrated shots: usually false.
- Poses: `point` (accuse/explain), `think` (plotting), `shrug` (confused), `armsUp` (win/panic),
  `hold` + `item` (show the object of the story), `facepalm`, `wave`.

## Sets (3D)
| set | use for | notes |
|-----|---------|-------|
| `street` | town life, establishing | block buildings, awnings, lamps, signs |
| `market` | trade, prices, crowds | street + three stalls with fruit |
| `interior` | offices, control rooms, homes, night plotting | wood room, hanging lamp, window, shelves, clock |
| `vault` | banks, treasure, money | bright room with a big round vault door |
| `field` | farms, countryside, history | crop rows, fence, windmill, cypress trees |
| `sea` | ships, harbors | animated waves + dock |
| `sky` | flight, falling, dreams | clouds above and below, no ground shadow |
| `trench` | war, front lines, sieges | dirt walls, sandbags, duckboards, barbed wire |

Event props for showing the thing itself (history and disaster topics): `tank` (big riveted
tank/silo), `wave` (surging liquid wall; `color` for molasses/mud/lava), `fire` (flickering
flames with light), `crowd` (12 small townsfolk), `car` (1910s open-top car; give riders the
same `z` as the car to seat them), plus `ship`, `plane`, `truck`, `house`.
`time`: `day` (warm), `dusk` (purple/orange, best for drama), `night` (blue + warm practicals).
Reuse a set for continuity; change `time` to show time passing; 3-6 different sets per reel.

## Shots and camera
- Shot sizes: `wide` (establish, crowds, props), `medium` (1-2 characters, default), `close`
  (reaction, face in upper half), `extreme` (big face / object detail).
- Moves: `pushIn` (default; tension), `pullOut` (reveal scale), `panLeft/panRight` (follow,
  compare), `orbit` (triumph), `tiltUp` (reveal something tall), `whip` (comic cut, new location),
  `shake` (impact, shouting). The camera always moves a little; never fully static.
- Rhythm: wide -> medium -> close, then reset. Reaction close-up every 3-5 shots. Put a
  `whip` or `flash` on big turns, `shake` + `boom` on impacts.
- Positions: actors `x` in -2.5..2.5 (left/right), `z` -3..1.5 (back/front). Keep the speaker at
  x near 0 for close-ups.
- What a 9:16 shot can see around its subject (half-width, world units): wide ±1.75,
  medium ±1.07, close ±0.6, extreme ±0.37. Signs/screens must sit inside that or they get cut.
- Two-shots / groups: leave `camera.target` out. The camera then aims at the group's center and
  backs off until everyone fits (e.g. x -0.7 and 0.7 at medium). Set `target` only when you want
  one person framed and accept that others may fall out of frame (validate warns).
- Prop-only shots (no actors) frame the first prop automatically by its size; use `scale`,
  `scaleY` and `rotation` (degrees) to shape it.

## 3D finish (keeps characters 2D)
From the best reference: about half its shots are pure 3D objects, every light source glows, the
background is soft, and the air has particles. The template does this automatically:
- **Bloom**: anything brighter than white glows - lamps, windows at night, sun/moon, fire,
  muzzle flash, vacuum tubes. Characters are drawn below the threshold, so they never glow.
- **Depth of field**: focus follows the camera target; background melts at close range.
- **Particles**: auto per mood (dusk dust, night embers/fireflies, trench ash); override per
  scene with `particles: dust | embers | fireflies | snow | ash | none`.
- Tune or disable per reel: `meta.fx: { bloom: 1.1, dof: true, particles: true }`.
- Insert props built for close-ups: `tubes` (glowing vacuum tubes), `cannon` (`spin: true` =
  fires with recoil and flash), `biplane`, `car`, `tank`, `wave`, `fire`, `calendar`, `screen`.
- `trench` set (WWI style: dirt walls, sandbags, duckboards, barbed wire, lantern at night).

## Light and weather (immersion)
- `time`: `day`, `sunset` (low gold sun, long shadows, rim light, sun shafts), `dusk`, `night`.
- `weather` per scene: `clear`, `rain` (rain streaks, wet shiny ground with puddles, rain audio),
  `storm` (heavier rain, dark clouds, lightning bolts + screen flashes synced to real thunder),
  `fog` (short fog distance), `snow` (use `particles: "snow"`).
- Sun shafts (god rays) appear automatically outdoors at day/sunset/dusk when the sun is in view;
  soft contact shadows (ambient occlusion) in every shot. Turn off per reel with
  `meta.fx: { rays: false, ao: false }` if a render is too slow.
- Use light to tell the story: daylight for normal life, sunset for the turn, storm for the
  disaster, night with warm practicals for plotting and aftermath.

## Detail level
Sets are not low-poly: textured plaster/brick, framed windows with shutters and balconies,
tiled roofs and chimneys, cobblestones, ornate lamps, wood grain. Characters stay flat 2D but
now have sleeves, brown mitten gloves, collars, buttons, a pocket, eye highlights and ears.
Use `arms: "stick"` for the old thin-arm look, `hands: "#hex"` for glove color, `belt: true`.

## Captions
- `meta.captionStyle`: `punch` (ALL CAPS, heavy outline, bouncy - comedy/series) or `clean`
  (sentence case, soft shadow - history/explainer, like the best-performing reference).
- 1-2 words per caption, synced to the voice. `highlight` the scene's keyword(s); numbers are
  auto-highlighted in `punch`.
- `meta.accent`: one accent color for the whole reel (`#FFC83D` gold, `#FF8A3D` orange).

## On-screen data
- `overlay.equation` for rules/exchange rates ("1 COIN = $1"), `counter` for big numbers
  ("4,000,000" + sub "MILES"), `stamp` for verdicts ("BANNED", "TOO LATE"), `title` for chapter
  cards. `props.screen` / `props.calendar` / `props.sign` put text inside the world instead.

## Color and finish
- `meta.grade` auto-follows time of day (warm/dusk/cool); `tiltShift` on gives the miniature
  look; vignette is always on.
- Branding: `meta.watermark` (small, top-center), `meta.tag` ("DRAMATIZATION").

## Sound
- Music bed always on, low (`musicVolume` 0.10-0.18). `audio/music/bed.wav` (playful) for
  series/comedy, `audio/music/bed-mystery.wav` for history/explainer.
- SFX on cuts that matter, not every cut: `whoosh` (whip, location change), `pop` (character
  line, reveal), `ding` (rule/number appears), `cash` (money win), `boom` (impact), `tick`
  (time/decision).
