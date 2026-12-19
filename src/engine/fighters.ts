import type { DamageType, Fighter, Form, Grade, Move, Resistances } from './types'

export const DAMAGE: Record<DamageType, { name: string; color: string; about: string }> = {
  crush: { name: 'RED', color: '#ef4444', about: 'Physical damage' },
  static: { name: 'WHITE', color: '#f8fafc', about: 'Mental damage' },
  damp: { name: 'BLACK', color: '#a855f7', about: 'Combined physical and mental damage' },
  toll: { name: 'PALE', color: '#22d3ee', about: 'True damage that bypasses ordinary defenses' },
}
export const DAMAGE_TYPES = Object.keys(DAMAGE) as DamageType[]
export const GRADES: Grade[] = ['ZAYIN', 'TETH', 'HE', 'WAW', 'ALEPH']

export const resistLabel = (m: number) =>
  m < 0 ? 'Soaks up' : m === 0 ? 'Immune' : m <= 0.5 ? 'Shrugs off' : m < 1 ? 'Tough' : m === 1 ? 'Normal' : m < 1.5 ? 'Soft' : m < 2 ? 'Weak' : 'Breaks'

const r = (crush: number, stat: number, damp: number, toll: number): Resistances => ({ crush, static: stat, damp, toll })
const form = (sprite: string, hp: number, speed: number, resist: Resistances, body: [radius: number, height: number, stance: number], moves: Move[]): Form =>
  ({ sprite, hp, speed, resist, radius: body[0], height: body[1], stance: body[2], moves })

export const FIGHTERS: Fighter[] = [
  {
    id: 'clasp', tag: 1, name: 'Punishing Bird', grade: 'ZAYIN', color: '#e99aa9',
    found: 'ZAYIN: A small, unassuming bird Abnormality. Its beak is far more dangerous than its size suggests.',
    trick: 'Usually harmless-looking, it retaliates with a sudden bite when struck or provoked.',
    quote: "Small things remember every blow.",
    forms: [form('clasp', 700, 120, r(0.8, 1.2, 1.5, 1), [52, 130, 78], [
      { id: 'nibble', name: 'Peck', kind: 'melee', clip: 'attack', type: 'crush', damage: [5, 9], range: [0, 92], cooldown: 0.5, sfx: 'peck' },
      { id: 'snap', name: 'Counter Peck', kind: 'melee', clip: 'special', type: 'crush', damage: [185, 225], range: [0, 135], cooldown: 1.2, knock: 120, heavy: true, triggered: true, sfx: 'snap' },
    ])],
  },
  {
    id: 'ten-past', tag: 2, name: 'Scorched Girl', grade: 'TETH', color: '#e99aa9',
    found: 'TETH: A childlike Abnormality that approaches its target before erupting in a powerful explosion.',
    trick: 'Its warning bell signals an imminent detonation; the blast also damages the Abnormality itself.',
    quote: "A little flame can turn the whole room into ash.",
    forms: [form('ten-past', 780, 150, r(1, 0.5, 1.5, 0.8), [52, 165, 90], [
      { id: 'ring', name: 'Pyroclastic Detonation', kind: 'ring', clip: 'attack', type: 'crush', damage: [400, 480], range: [0, 150], cooldown: 0.5, knock: 170, heavy: true, sfx: 'boom', windupSfx: 'ring' },
    ])],
  },
  {
    id: 'ferrule', tag: 3, name: 'Der Freischütz', grade: 'HE', color: '#e6bd4c',
    found: 'HE: A mysterious gunslinger who offers a powerful shot in exchange for a price.',
    trick: 'Fires a long-range magical bullet that can pass through multiple targets.',
    quote: "One shot is enough to settle the account.",
    forms: [form('ferrule', 880, 78, r(1.2, 1, 0.2, 1.2), [56, 250, 720], [
      { id: 'tip', name: 'Magic Bullet', kind: 'bolt', clip: 'attack', type: 'crush', damage: [150, 185], range: [190, 1600], cooldown: 2.3, knock: 60, heavy: true, sfx: 'shot' },
      { id: 'shove', name: 'Recoil', kind: 'melee', clip: 'special', type: 'crush', damage: [34, 48], range: [0, 190], cooldown: 2.4, knock: 330, cleave: true, sfx: 'shove' },
    ])],
  },
  {
    id: 'no-such-address', tag: 4, name: 'Funeral of the Dead Butterflies', grade: 'HE', color: '#e6bd4c',
    found: 'HE: A solemn funeral procession surrounded by pale butterflies and the memory of the departed.',
    trick: 'Sends waves of spectral butterflies across the arena in a repeated ranged assault.',
    quote: "Carry the departed gently. Their wings are not gentle.",
    forms: [form('no-such-address', 980, 88, r(1, 0.8, 1.8, 0.6), [62, 170, 470], [
      { id: 'volley', name: 'Funeral Procession', kind: 'volley', clip: 'attack', type: 'damp', damage: [21, 28], range: [0, 900], cooldown: 1.2, sfx: 'paper' },
    ])],
  },
  {
    id: 'padlock-nine', tag: 5, name: 'Little Red Riding Hooded Mercenary', grade: 'WAW', color: '#d94b4b',
    found: 'WAW: A hired hunter who carries a contract to eliminate the Big and Will be Bad Wolf.',
    trick: 'Her fixation on her assigned prey makes the encounter especially dangerous when the Wolf appears.',
    quote: "The hunt ends only when the contract is paid.",
    forms: [form('padlock-nine', 2000, 82, r(0.4, 1, 1.5, 1), [72, 235, 165], [
      { id: 'chain', name: 'Bloodhound Slash', kind: 'melee', clip: 'attack', type: 'crush', damage: [84, 104], range: [0, 215], cooldown: 0.9, cleave: true, knock: 50, sfx: 'chain' },
      { id: 'shackle', name: 'Hunt’s End', kind: 'melee', clip: 'special', type: 'crush', damage: [135, 165], range: [0, 190], cooldown: 6.5, stun: 0.9, cleave: true, heavy: true, sfx: 'slam', windupSfx: 'chain' },
    ])],
  },
  {
    id: 'spare-key', tag: 6, name: 'Big and Will be Bad Wolf', grade: 'WAW', color: '#d94b4b',
    found: 'WAW: A predatory wolf Abnormality driven by hunger, speed, and an instinct to hunt.',
    trick: 'Rushes its target with repeated attacks and uses a howl to intensify its assault.',
    quote: "Never mistake hunger for hesitation.",
    forms: [form('spare-key', 1380, 220, r(0.8, 1.2, 1, 0.6), [50, 225, 138], [
      { id: 'stab', name: 'Frenzy', kind: 'melee', clip: 'attack', type: 'crush', damage: [28, 37], range: [0, 172], cooldown: 0.6, sfx: 'stab' },
      { id: 'jingle', name: 'Howl', kind: 'buff', clip: 'special', type: 'static', damage: [0, 0], range: [0, 500], cooldown: 10, sfx: 'jingle' },
    ])],
  },
  {
    id: 'last-slide', tag: 7, name: 'Queen of Hatred', grade: 'WAW', color: '#d94b4b',
    found: 'WAW: A magical-girl Abnormality whose desire for justice can collapse into uncontrollable hostility.',
    trick: 'Uses ranged justice beams and evasive movement; its unstable state makes it increasingly dangerous.',
    quote: "Justice shines brightest when it is about to break.",
    forms: [
      form('last-slide', 1180, 92, r(1.2, 0.5, 1, 1), [64, 200, 430], [
        { id: 'slide', name: 'Justice Beam', kind: 'bolt', clip: 'attack', type: 'static', damage: [78, 96], range: [0, 1100], cooldown: 0.7, sfx: 'click' },
      ]),
      form('last-slide-hot', 720, 46, r(0.8, 0.5, 0.8, 0.8), [66, 205, 520], [
        { id: 'white', name: 'Magical Girl’s Judgment', kind: 'beam', clip: 'attack', type: 'toll', damage: [23, 29], range: [0, 1600], cooldown: 1.5, heavy: true, sfx: 'beam' },
      ]),
    ],
  },
  {
    id: 'lullaby-box', tag: 8, name: 'Big Bird', grade: 'WAW', color: '#d94b4b',
    found: 'WAW: A colossal bird Abnormality associated with a forest, a lantern, and an unnerving gaze.',
    trick: 'Its hypnotic gaze can leave a target vulnerable before it moves in to attack.',
    quote: "Keep your eyes open. The forest is watching.",
    forms: [form('lullaby-box', 1720, 96, r(0.9, 0.2, 1.3, 1), [68, 215, 122], [
      { id: 'sing', name: 'Hypnotic Gaze', kind: 'lull', clip: 'special', type: 'static', damage: [24, 32], range: [0, 620], cooldown: 7, stun: 2.6, sfx: 'lullaby' },
      { id: 'lid', name: 'Devouring Bite', kind: 'melee', clip: 'attack', type: 'crush', damage: [98, 120], range: [0, 160], cooldown: 1.1, sfx: 'lid' },
    ])],
  },
  {
    id: 'running-fare', tag: 9, name: 'Judgement Bird', grade: 'WAW', color: '#d94b4b',
    found: 'WAW: A judge-like bird Abnormality that weighs its subject before delivering a sentence.',
    trick: 'Its judgment grows more dangerous as the target accumulates marks.',
    quote: "Every sin has weight. Every weight has a verdict.",
    forms: [form('running-fare', 1950, 145, r(1, 1, 0.8, -0.5), [66, 220, 170], [
      { id: 'lash', name: 'Weight of Sin', kind: 'melee', clip: 'attack', type: 'toll', damage: [22, 30], range: [0, 215], cooldown: 0.85, sfx: 'fare' },
    ])],
  },
  {
    id: 'overpacked', tag: 10, name: 'Mountain of Smiling Bodies', grade: 'WAW', color: '#9868c7',
    found: 'WAW: A grotesque mass formed from many bodies, growing larger as it consumes its surroundings.',
    trick: 'Consumes fallen units and Clerks to recover and advance through increasingly dangerous forms.',
    quote: "Nothing is lost after it has been swallowed.",
    forms: [
      form('overpacked-1', 1450, 160, r(0.8, 1, 0.3, 1.3), [58, 130, 95], [
        { id: 'bite', name: 'Consume', kind: 'melee', clip: 'attack', type: 'damp', damage: [58, 74], range: [0, 112], cooldown: 0.6, sfx: 'consume' },
      ]),
      form('overpacked-2', 2250, 140, r(0.7, 1, 0.2, 1.2), [82, 195, 130], [
        { id: 'bite', name: 'Mass Consumption', kind: 'melee', clip: 'attack', type: 'damp', damage: [92, 116], range: [0, 155], cooldown: 0.75, cleave: true, sfx: 'devour' },
      ]),
      form('overpacked-3', 3000, 110, r(0.6, 0.8, 0.1, 1.2), [104, 260, 155], [
        { id: 'bite', name: 'Smiling Mass', kind: 'melee', clip: 'attack', type: 'damp', damage: [135, 170], range: [0, 200], cooldown: 0.8, cleave: true, knock: 90, heavy: true, sfx: 'mass' },
      ]),
    ],
  },
  {
    id: 'second-chair', tag: 11, name: 'Nothing There', grade: 'ALEPH', color: '#9868c7',
    found: 'ALEPH: A highly adaptive organism that imitates familiar forms before revealing its true nature.',
    trick: 'Changes form as the encounter progresses, ending in a powerful humanoid form with devastating attacks.',
    quote: "One more face. One more goodbye.",
    forms: [
      form('second-chair', 820, 88, r(0.7, 1, 1, 1), [58, 205, 100], [
        { id: 'bash', name: 'First Encounter', kind: 'melee', clip: 'attack', type: 'crush', damage: [44, 58], range: [0, 125], cooldown: 0.8, knock: 40, sfx: 'bash' },
      ]),
      form('second-chair-open', 1400, 160, r(0.4, 0.8, 1.3, 0.8), [62, 250, 215], [
        { id: 'encore', name: 'Goodbye', kind: 'melee', clip: 'attack', type: 'crush', damage: [195, 240], range: [0, 290], cooldown: 2.6, cleave: true, knock: 130, heavy: true, sfx: 'bow' },
        { id: 'pluck', name: 'Mimicry Strike', kind: 'bolt', clip: 'special', type: 'static', damage: [52, 66], range: [130, 800], cooldown: 1.1, sfx: 'pluck' },
      ]),
    ],
  },
  {
    id: 'dead-air', tag: 12, name: 'Blue Star', grade: 'ALEPH', color: '#9868c7',
    found: 'ALEPH: A vast, star-like presence that calls to living beings and emits a devastating wave.',
    trick: 'Its call reaches across the entire arena, followed by a pulse that threatens every target.',
    quote: "All things return to the same distant star.",
    forms: [form('dead-air', 2700, 66, r(1, -0.5, 0.7, 0.5), [86, 245, 210], [
      { id: 'broadcast', name: 'Blue Star Pulse', kind: 'pulse', clip: 'special', type: 'static', damage: [120, 145], range: [0, 1600], cooldown: 3.6, heavy: true, sfx: 'pulse' },
      { id: 'aerial', name: 'Starfall Tendril', kind: 'melee', clip: 'attack', type: 'crush', damage: [48, 62], range: [0, 230], cooldown: 0.9, sfx: 'poke' },
    ])],
  },
]

export const MITTEN: Fighter = {
  id: 'stray-mitten', tag: 0, name: 'Clerk', grade: 'ZAYIN', color: '#9299a4',
  found: 'FACILITY STAFF: A low-threat employee unit deployed as arena fodder.',
  trick: 'Clerks can be dispatched into the arena and consumed by certain Abnormalities.',
  quote: "An employee is still an employee, even in a breach.",
  forms: [form('stray-mitten', 70, 135, r(1, 1, 1, 1), [26, 80, 46], [
    { id: 'slap', name: 'Damp slap', kind: 'melee', clip: 'attack', type: 'damp', damage: [5, 9], range: [0, 62], cooldown: 1.2, sfx: 'slap' },
  ])],
}

export const byId = (id: string): Fighter => {
  const f = FIGHTERS.find((x) => x.id === id)
  if (!f) throw new Error(`No fighter called "${id}"`)
  return f
}
