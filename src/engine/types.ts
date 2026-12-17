export type DamageType = 'crush' | 'static' | 'damp' | 'toll'
export type Grade = 'ZAYIN' | 'TETH' | 'HE' | 'WAW' | 'ALEPH'
export type Clip = 'idle' | 'walk' | 'attack' | 'special' | 'dead'

/** -1 soaks the damage up as health, 0 ignores it, 1 is normal, 2 is double. */
export type Resistances = Record<DamageType, number>

export type MoveKind = 'melee' | 'bolt' | 'volley' | 'beam' | 'pulse' | 'ring' | 'lull' | 'buff'

export interface Move {
  id: string
  name: string
  kind: MoveKind
  clip: 'attack' | 'special'
  type: DamageType
  /** Damage per hit, rolled evenly between the two. */
  damage: [number, number]
  /** Allowed distance to the target, centre to centre. */
  range: [number, number]
  /** Seconds before the move can be used again. */
  cooldown: number
  /** Melee only: hits everything in reach instead of the target alone. */
  cleave?: boolean
  /** Pixels of knockback. */
  knock?: number
  /** Seconds the target is stunned. */
  stun?: number
  /** Screen shake and a bigger number. */
  heavy?: boolean
  /** Only used through a trait, never picked by the fighter itself. */
  triggered?: boolean
  sfx: string
  /** Played when the wind-up starts. */
  windupSfx?: string
}

export interface Form {
  /** Folder in /public/sprites. */
  sprite: string
  hp: number
  /** Pixels per second. */
  speed: number
  resist: Resistances
  moves: Move[]
  /** Rough half-width of the body. */
  radius: number
  /** Height to hang numbers and status icons from. */
  height: number
  /** Distance the fighter tries to stand at. */
  stance: number
}

export interface Fighter {
  id: string
  tag: number
  name: string
  grade: Grade
  /** Where it was handed in. */
  found: string
  /** What it does, in one line. */
  trick: string
  /** Original fan-project line shown in the containment dossier. */
  quote?: string
  color: string
  forms: Form[]
}

export interface Status { rage: boolean; sleep: number; stun: number; haste: number; marks: number }

export interface Unit {
  uid: number
  def: Fighter
  team: string
  fodder: boolean
  tint: number
  x: number
  /** Small vertical offset so crowds read as depth. */
  lane: number
  facing: 1 | -1
  hp: number
  maxHp: number
  form: number
  alive: boolean
  clip: Clip
  /** Goes up every time a one-shot clip starts, so the view can replay it. */
  clipSeq: number
  action: { move: Move; t: number; dur: number; hits: number[]; next: number; target: number } | null
  cooldowns: Record<string, number>
  sleep: number
  stun: number
  haste: number
  rage: boolean
  /** Invulnerable while changing form. */
  morph: number
  morphTo: number
  angry: number
  marks: number
  counter: number
  gulps: number
  bites: number
  fare: number
  age: number
  deadFor: number
  push: number
  beam: { t: number; tick: number } | null
  dealt: number
}

export interface Projectile {
  uid: number
  kind: 'bolt' | 'letter' | 'slide' | 'note'
  owner: number
  team: string
  x: number
  y: number
  dir: 1 | -1
  t: number
  life: number
  /** Arc shots: start, end. Bolts: speed. */
  x0: number
  y0: number
  x1: number
  y1: number
  arc: number
  speed: number
  target: number
  move: Move
  hit: number[]
  mult: number
}

export type LogTone = 'plain' | 'good' | 'bad' | 'station'
export type BattleEvent =
  | { kind: 'damage'; uid: number; x: number; y: number; amount: number; type: DamageType; mult: number; heavy: boolean; fodder: boolean }
  | { kind: 'heal'; uid: number; x: number; y: number; amount: number }
  | { kind: 'sfx'; name: string }
  | { kind: 'shake'; power: number }
  | { kind: 'fx'; name: 'spark' | 'boom' | 'pulse' | 'blink' | 'rage' | 'morph' | 'gulp' | 'snap' | 'slash' | 'lull' | 'muzzle'; x: number; y: number; dir: 1 | -1; type?: DamageType }
  | { kind: 'log'; t: number; text: string; tone: LogTone; type?: DamageType }
  | { kind: 'ko'; uid: number }
  | { kind: 'end'; winner: string | null; text: string }

export type Alarm = 0 | 1 | 2
export interface Modifiers { mittens: boolean; alarm: Alarm }
