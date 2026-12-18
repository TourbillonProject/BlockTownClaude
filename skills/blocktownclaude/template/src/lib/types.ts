// Episode schema for BlockTownClaude. One JSON file = one reel.
// Keep this file in sync with references/episode-schema.md and scripts/validate.mjs.

export type SetName = 'street' | 'market' | 'interior' | 'field' | 'sea' | 'sky' | 'vault' | 'trench';
export type Particles = 'dust' | 'embers' | 'fireflies' | 'snow' | 'ash' | 'none';
export type TimeOfDay = 'day' | 'sunset' | 'dusk' | 'night';
export type Weather = 'clear' | 'rain' | 'storm' | 'snow' | 'fog';
export type Shot = 'wide' | 'medium' | 'close' | 'extreme';
export type Move = 'static' | 'pushIn' | 'pullOut' | 'panLeft' | 'panRight' | 'orbit' | 'tiltUp' | 'whip' | 'shake' | 'dollyIn' | 'arc' | 'crane';
export type Expression =
  | 'neutral' | 'happy' | 'laugh' | 'shocked' | 'sad' | 'smug' | 'angry' | 'worried' | 'sleepy' | 'wink';
export type Pose = 'idle' | 'wave' | 'point' | 'think' | 'shrug' | 'armsUp' | 'hold' | 'facepalm';
export type Item = 'coin' | 'bread' | 'potato' | 'card' | 'bag' | 'box' | 'phone' | 'comb' | 'none';
export type Hair = 'bald' | 'short' | 'curly' | 'long' | 'bun' | 'wig' | 'spiky';
export type Hat = 'none' | 'cap' | 'tricorn' | 'captain' | 'helmet' | 'beanie' | 'crown' | 'tophat' | 'hardhat';

export type CastMember = {
  name: string;
  hair?: Hair;
  hairColor?: string;
  hat?: Hat;
  hatColor?: string;
  outfit?: string;        // main torso color
  outfitAccent?: string;  // stripes / tie / buttons
  stripes?: boolean;
  tie?: boolean;
  mustache?: boolean;
  glasses?: boolean;
  skin?: string;          // head color, default off-white
  height?: number;        // 0.8 (kid) .. 1.2 (tall); default 1
  bling?: boolean;        // gold chain (rich guy)
  arms?: 'sleeve' | 'stick'; // sleeve = outfit-colored arms + mitten hands (default), stick = thin ink arms
  hands?: string;         // glove/skin color of the hands (default dark ink)
  belt?: boolean;
  collar?: boolean;       // shirt collar + buttons (default true for adults)
};

export type Actor = {
  id: string;              // key in cast
  x?: number;              // -3..3 (left/right), default 0
  z?: number;              // -3..2 (back/front), default 0
  expression?: Expression;
  pose?: Pose;
  item?: Item;
  talking?: boolean;       // mouth flaps while scene plays
  facing?: 1 | -1;         // mirror
  enter?: 'none' | 'pop' | 'slideLeft' | 'slideRight' | 'drop';
  bounce?: boolean;        // idle hop (excited)
};

export type Prop = {
  type: 'sign' | 'crate' | 'barrel' | 'coinPile' | 'lamp' | 'tree' | 'table' | 'screen' | 'pedestal' | 'ship' | 'plane' | 'truck' | 'house' | 'fence' | 'calendar' | 'bigItem'
    | 'tank' | 'wave' | 'fire' | 'crowd' | 'car' | 'cannon' | 'biplane' | 'tubes' | 'sandbags' | 'bomb';
  x?: number;
  y?: number;
  z?: number;
  scale?: number;
  scaleY?: number;         // extra vertical stretch (tall tanks, big waves)
  rotation?: number;       // degrees around the vertical axis
  text?: string;           // sign / screen / calendar text
  color?: string;
  item?: Item;             // for bigItem (hero close-up object)
  spin?: boolean;
  drive?: number;          // car: drives forward at this speed (units/s); wheels turn only when it moves
  brake?: boolean;         // car: with drive, slows to a stop by the end of the shot
  travelled?: number;      // (internal) distance driven this frame
};

export type Overlay = {
  type: 'equation' | 'stamp' | 'counter' | 'title';
  text: string;
  sub?: string;
  color?: string;
};

export type Scene = {
  id: string;
  text: string;            // narration spoken during this scene (VO)
  set: SetName;
  time?: TimeOfDay;
  camera?: { shot?: Shot; move?: Move; target?: string; height?: number };
  actors?: Actor[];
  props?: Prop[];
  overlay?: Overlay;
  sfx?: 'whoosh' | 'pop' | 'ding' | 'boom' | 'tick' | 'cash' | 'thunder' | 'explosion' | 'gunshot' | 'gong' | 'glass' | 'slam' | 'engine' | 'crowd' | 'heartbeat' | 'typewriter' | 'applause' | 'hooves' | 'camera' | 'footsteps' | 'door' | 'clang' | 'none';
  ambience?: 'crowd' | 'rain' | 'storm' | 'none'; // background loop under this shot (rain/storm also come from weather)
  weather?: Weather;       // rain/storm add rain, wet ground, lightning + thunder, ambience audio
  highlight?: string[];    // words painted in accent color in captions
  hud?: { left?: string; right?: string };  // per-scene HUD override (counters that change)
  flash?: boolean;         // white flash at cut
  particles?: Particles;   // override the automatic air particles for this shot
  minSeconds?: number;     // only used when no timing exists yet
};

export type WordTiming = { w: string; start: number; end: number; scene: number };

export type Episode = {
  meta: {
    title: string;
    format: 'series' | 'explainer' | 'history';
    fps?: number;
    accent?: string;              // caption highlight color
    captionStyle?: 'punch' | 'clean';
    watermark?: string;           // small top-center brand
    tag?: string;                 // e.g. "DRAMATIZATION"
    hud?: { left?: string; right?: string; icon?: 'coin' | 'none' };
    cta?: { top: string; word: string; sub?: string; seconds?: number };
    grade?: 'warm' | 'cool' | 'dusk' | 'none';
    voice?: string;               // public/ path to narration audio
    voiceOffset?: number;         // seconds of silence before the voice starts (set by narrate.mjs)
    music?: string;               // public/ path to music bed
    musicVolume?: number;         // 0..1, default 0.16
    sfxVolume?: number;           // 0..1, default 0.5
    tiltShift?: boolean;          // miniature/diorama blur bands
    fx?: { bloom?: number; dof?: boolean; particles?: boolean; ao?: boolean; rays?: boolean }; // cinematic 3D finish, all on by default
  };
  cast: Record<string, CastMember>;
  scenes: Scene[];
  timing?: { words: WordTiming[]; sceneStarts: number[]; total: number }; // written by scripts/narrate.mjs
};
