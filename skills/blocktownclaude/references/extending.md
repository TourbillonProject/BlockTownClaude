# Extending the template

All code is in `template/src`. After any change: `npx tsc -p .` (checks the code, not your
episode JSON - that is `npm run validate`) then `npm run stills`.

| Add a... | Edit | Also update |
|----------|------|-------------|
| hat / hair style | `scene/drawCharacter.ts` (`drawHat`, `drawHairFront/Back`) | `lib/types.ts` `Hat`/`Hair`, `scripts/validate.mjs` lists, `references/episode-schema.md` |
| expression | `drawCharacter.ts` (`eyes`, `mouth`) | `Expression` type, validate list |
| pose | `drawCharacter.ts` `handsFor` | `Pose` type, validate list |
| held item | `drawCharacter.ts` `drawItem` | `Item` type, validate list |
| prop | `scene/Props.tsx` `PropView` switch | `Prop['type']`, validate list |
| set | `scene/Sets.tsx` (new component + `SetView`) | `SetName`, validate list, style-bible table |
| camera move | `scene/World.tsx` `cameraFor` | `Move`, validate list |
| SFX | add wav to `public/audio/sfx/` (or synthesize in `scripts/make-audio.mjs`) | `SFX` map in `Video.tsx`, `Scene['sfx']`, validate list |
| caption style | `ui/Overlays.tsx` `Captions` | `captionStyle` union |

Conventions
- Characters are Canvas2D drawings (512x800) on camera-facing planes. Keep strokes ~11 px ink
  `#1c1b22`, flat fills, one soft shade. Anything drawn must be deterministic per frame (no
  `Math.random()`; use `rng(seed)` from `scene/util3d.ts`).
- 3D props: primitives + `meshStandardMaterial`, low-poly, saturated colors, cast shadows.
  Text on 3D surfaces via `textTexture()`.
- Every animation is a pure function of `useCurrentFrame()` - Remotion renders frames out of
  order in parallel tabs.
- Want a real 3D model? Load a GLB with `useGLTF` from `@react-three/drei` (add the dependency)
  inside `delayRender`/`continueRender`, or drop it in `public/` and use three's `GLTFLoader`.
