# Episode JSON schema

Source of truth: `template/src/lib/types.ts` (TypeScript) and `template/scripts/validate.mjs`.

```jsonc
{
  "meta": {
    "title": "string",
    "format": "series | explainer | history",
    "fps": 30,
    "accent": "#FFC83D",                 // caption keyword / overlay accent
    "captionStyle": "punch | clean",
    "watermark": "MY BRAND",             // optional, small top-center
    "tag": "DRAMATIZATION",              // optional, top-left (hidden when a HUD is shown)
    "hud": { "left": "DAY 1", "right": "COINS: 0", "icon": "coin | none" },   // optional (series)
    "cta": { "top": "COMMENT", "word": "ZERO", "sub": "for part 2", "seconds": 3.5 },  // optional end card, plays AFTER the last word (adds `seconds` to the reel)
    "grade": "warm | cool | dusk | none", // optional, default follows scene time
    "music": "audio/music/mystery.mp3",   // mystery | war | suspense | comedy | sneaky | sad | epic | tense | action | uplifting | oldtime | calm (.mp3, credit needed) or bed.wav / bed-mystery.wav (no credit)
    "musicVolume": 0.14,
    "sfxVolume": 0.45,
    "tiltShift": true,
    "fx": { "bloom": 1.1, "dof": true, "particles": true, "ao": true, "rays": true },   // cinematic 3D finish (default on)
    "voice": "audio/vo/<slug>.wav",       // written by npm run narrate
    "voiceOffset": 0.15                   // written by npm run narrate (ElevenLabs only)
  },
  "cast": {
    "<id>": {
      "name": "string",
      "hair": "bald | short | curly | long | bun | wig | spiky",
      "hairColor": "#6B3E1F",
      "hat": "none | cap | tricorn | captain | helmet | beanie | crown | tophat | hardhat",
      "hatColor": "#hex",
      "outfit": "#F2C230", "outfitAccent": "#8A5A2B",
      "stripes": false, "tie": false, "mustache": false, "glasses": false, "bling": false,
      "skin": "#F4F1EA", "height": 1.0
    }
  },
  "scenes": [
    {
      "id": "unique-id",
      "text": "Narration spoken during this shot.",
      "set": "street | market | interior | vault | field | sea | sky | trench",
      "particles": "dust | embers | fireflies | snow | ash | none",   // optional, auto by time/set
      "time": "day | sunset | dusk | night",
      "weather": "clear | rain | storm | fog | snow",   // optional; storm = lightning + thunder
      "camera": { "shot": "wide | medium | close | extreme",
                  "move": "static | pushIn | pullOut | panLeft | panRight | orbit | tiltUp | whip | shake | dollyIn | arc | crane",
                  "target": "<actor id> | prop:<n> | prop:<n>:<detail>", "height": 0 },   // car details: plate, headlamp, wheel, driver, rear, hood, windscreen, flag
      "actors": [
        { "id": "<cast id>", "x": 0, "z": 0,
          "expression": "neutral | happy | laugh | shocked | sad | smug | angry | worried | sleepy | wink",
          "pose": "idle | wave | point | think | shrug | armsUp | hold | facepalm",
          "item": "coin | bread | potato | card | bag | box | phone | comb | none",
          "talking": false, "facing": 1, "enter": "none | pop | slideLeft | slideRight | drop", "bounce": false }
      ],
      "props": [
        { "type": "sign | crate | barrel | coinPile | lamp | tree | table | screen | pedestal | ship | plane | truck | house | fence | calendar | bigItem | tank | wave | fire | crowd | car | cannon | biplane | tubes | sandbags",
          "x": 0, "y": 0, "z": -1, "scale": 1, "scaleY": 1, "rotation": 0, "text": "for sign/screen/calendar (\\n = new line)",
          "color": "#hex", "item": "for bigItem", "spin": false,
          "drive": 1.2, "brake": false }   // car only: drive speed (units/s); brake = slow to a stop
      ],
      "overlay": { "type": "equation | stamp | counter | title", "text": "1 COIN = $1", "sub": "optional", "color": "#hex" },
      "sfx": "whoosh | pop | ding | boom | explosion | gunshot | thunder | gong | glass | slam | tick | cash | engine | crowd | heartbeat | typewriter | applause | hooves | camera | footsteps | door | clang | none",
      "ambience": "crowd | rain | storm | none",   // optional background loop
      "highlight": ["keyword"],
      "hud": { "left": "DAY 2", "right": "COINS: 5" },
      "flash": false,
      "minSeconds": 0
    }
  ],
  "timing": { "words": [...], "sceneStarts": [...], "total": 0 }   // written by npm run narrate; do not hand-edit
}
```

Notes
- Scene duration comes from its narration. Without `timing`, it is estimated at 3.6 words/s.
- A scene with no `text` words is invalid; for a silent beat, use a one-word line ("Nothing.").
- After editing any scene `text`, run `npm run narrate` again (timing is per word).
- `narrate` rewrites the file compactly (short objects stay on one line) and appends `timing`.
- `bigItem` = a large 2D object billboard (hero close-up of a coin, potato, card...).
- Coordinates: ground is y=0; actors stand around z=0; buildings sit at z=-6; props default z=-1.
