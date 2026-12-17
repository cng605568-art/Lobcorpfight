import type { DamageType, Fighter, Form, Grade, Move, Resistances } from './types'

export const DAMAGE: Record<DamageType, { name: string; color: string; about: string }> = {
  crush: { name: 'Crush', color: '#ff7a4d', about: 'Weight, teeth and metal' },
  static: { name: 'Static', color: '#ffe169', about: 'Noise that gets in your head' },
  damp: { name: 'Damp', color: '#62e6b4', about: 'Rot, mould and wet wool' },
  toll: { name: 'Toll', color: '#cda2ff', about: 'Whatever you still owe' },
}
export const DAMAGE_TYPES = Object.keys(DAMAGE) as DamageType[]
export const GRADES: Grade[] = ['Minor', 'Odd', 'Grave', 'Do Not Return']

export const resistLabel = (m: number) =>
  m < 0 ? 'Soaks up' : m === 0 ? 'Immune' : m <= 0.5 ? 'Shrugs off' : m < 1 ? 'Tough' : m === 1 ? 'Normal' : m < 1.5 ? 'Soft' : m < 2 ? 'Weak' : 'Breaks'

const r = (crush: number, stat: number, damp: number, toll: number): Resistances => ({ crush, static: stat, damp, toll })
const form = (sprite: string, hp: number, speed: number, resist: Resistances, body: [radius: number, height: number, stance: number], moves: Move[]): Form =>
  ({ sprite, hp, speed, resist, radius: body[0], height: body[1], stance: body[2], moves })

export const FIGHTERS: Fighter[] = [
  {
    id: 'clasp', tag: 1, name: 'Clasp', grade: 'Minor', color: '#9a52b4',
    found: 'Under seat 14 on the 23:58, with exact change inside.',
    trick: 'Barely nips until something hits it. Then it bites back very, very hard.',
    forms: [form('clasp', 700, 120, r(0.8, 1.2, 1.5, 1), [52, 130, 78], [
      { id: 'nibble', name: 'Nibble', kind: 'melee', clip: 'attack', type: 'crush', damage: [5, 9], range: [0, 92], cooldown: 0.5, sfx: 'bite' },
      { id: 'snap', name: 'Snap shut', kind: 'melee', clip: 'special', type: 'crush', damage: [185, 225], range: [0, 135], cooldown: 1.2, knock: 120, heavy: true, triggered: true, sfx: 'chomp' },
    ])],
  },
  {
    id: 'ten-past', tag: 2, name: 'Ten-Past', grade: 'Minor', color: '#d63f2e',
    found: 'Platform 3 waiting room, going off.',
    trick: 'Walks up and rings until it explodes. Each blast costs it a third of its health.',
    forms: [form('ten-past', 780, 150, r(1, 0.5, 1.5, 0.8), [52, 165, 90], [
      { id: 'ring', name: 'Final call', kind: 'ring', clip: 'attack', type: 'crush', damage: [400, 480], range: [0, 150], cooldown: 0.5, knock: 170, heavy: true, sfx: 'boom', windupSfx: 'ring' },
    ])],
  },
  {
    id: 'ferrule', tag: 3, name: 'Ferrule', grade: 'Odd', color: '#4a5aa0',
    found: 'Hung on the rail of an empty carriage. It was not raining.',
    trick: 'Keeps its distance and fires its own tip clean through everyone in line.',
    forms: [form('ferrule', 880, 78, r(1.2, 1, 0.2, 1.2), [56, 250, 720], [
      { id: 'tip', name: 'Loose the tip', kind: 'bolt', clip: 'attack', type: 'crush', damage: [150, 185], range: [190, 1600], cooldown: 2.3, knock: 60, heavy: true, sfx: 'shot' },
      { id: 'shove', name: 'Spring open', kind: 'melee', clip: 'special', type: 'crush', damage: [34, 48], range: [0, 190], cooldown: 2.4, knock: 330, cleave: true, sfx: 'wood' },
    ])],
  },
  {
    id: 'no-such-address', tag: 4, name: 'No Such Address', grade: 'Odd', color: '#b9682f',
    found: 'Behind the mail chute, forty years late.',
    trick: 'Throws mildewed letters in fives. Every one that lands makes the next hurt more.',
    forms: [form('no-such-address', 980, 88, r(1, 0.8, 1.8, 0.6), [62, 170, 470], [
      { id: 'volley', name: 'Return to nobody', kind: 'volley', clip: 'attack', type: 'damp', damage: [21, 28], range: [0, 900], cooldown: 1.2, sfx: 'paper' },
    ])],
  },
  {
    id: 'padlock-nine', tag: 5, name: 'Padlock Nine', grade: 'Grave', color: '#cf8d2e',
    found: 'Fastened to a locker that is not on any plan of the station.',
    trick: 'Slow, armoured, swings its own chain. Loses its temper if Spare Key is in the room.',
    forms: [form('padlock-nine', 2000, 82, r(0.4, 1, 1.5, 1), [72, 235, 165], [
      { id: 'chain', name: 'Chain swing', kind: 'melee', clip: 'attack', type: 'crush', damage: [84, 104], range: [0, 215], cooldown: 0.9, cleave: true, knock: 50, sfx: 'chain' },
      { id: 'shackle', name: 'Shackle drop', kind: 'melee', clip: 'special', type: 'crush', damage: [135, 165], range: [0, 190], cooldown: 6.5, stun: 0.9, cleave: true, heavy: true, sfx: 'slam', windupSfx: 'chain' },
    ])],
  },
  {
    id: 'spare-key', tag: 6, name: 'Spare Key', grade: 'Grave', color: '#58d8b8',
    found: 'In a coat pocket. The coat was never handed in.',
    trick: 'Quick three-hit stabs and a jingle that speeds it up. Picks straight through Padlock Nine.',
    forms: [form('spare-key', 1380, 220, r(0.8, 1.2, 1, 0.6), [50, 225, 138], [
      { id: 'stab', name: 'Cut, turn, cut', kind: 'melee', clip: 'attack', type: 'crush', damage: [28, 37], range: [0, 172], cooldown: 0.6, sfx: 'stab' },
      { id: 'jingle', name: 'Jingle', kind: 'buff', clip: 'special', type: 'static', damage: [0, 0], range: [0, 500], cooldown: 10, sfx: 'jingle' },
    ])],
  },
  {
    id: 'last-slide', tag: 7, name: 'Last Slide', grade: 'Grave', color: '#dd6f34',
    found: 'Still running in a locked meeting room, pointed at the door.',
    trick: 'Blinks away and shoots slides. When it overheats, the bulb burns the whole platform.',
    forms: [
      form('last-slide', 1180, 92, r(1.2, 0.5, 1, 1), [64, 200, 430], [
        { id: 'slide', name: 'Next slide', kind: 'bolt', clip: 'attack', type: 'static', damage: [78, 96], range: [0, 1100], cooldown: 0.7, sfx: 'click' },
      ]),
      form('last-slide-hot', 720, 46, r(0.8, 0.5, 0.8, 0.8), [66, 205, 520], [
        { id: 'white', name: 'White screen', kind: 'beam', clip: 'attack', type: 'toll', damage: [23, 29], range: [0, 1600], cooldown: 1.5, heavy: true, sfx: 'beam' },
      ]),
    ],
  },
  {
    id: 'lullaby-box', tag: 8, name: 'Lullaby Box', grade: 'Grave', color: '#4a5cc0',
    found: 'On the departures desk each morning, however often it is moved.',
    trick: 'Sings one opponent to sleep, walks over, and drops the lid on them.',
    forms: [form('lullaby-box', 1720, 96, r(0.9, 0.2, 1.3, 1), [68, 215, 122], [
      { id: 'sing', name: 'Hush', kind: 'lull', clip: 'special', type: 'static', damage: [24, 32], range: [0, 620], cooldown: 7, stun: 2.6, sfx: 'lullaby' },
      { id: 'lid', name: 'Lid down', kind: 'melee', clip: 'attack', type: 'crush', damage: [98, 120], range: [0, 160], cooldown: 1.1, sfx: 'lid' },
    ])],
  },
  {
    id: 'running-fare', tag: 9, name: 'Running Fare', grade: 'Grave', color: '#f0bd2c',
    found: 'No taxi. Just the meter, counting.',
    trick: 'Charges a share of your full health, and the rate climbs with every hit.',
    forms: [form('running-fare', 1950, 145, r(1, 1, 0.8, -0.5), [66, 220, 170], [
      { id: 'lash', name: 'Itemised lash', kind: 'melee', clip: 'attack', type: 'toll', damage: [22, 30], range: [0, 215], cooldown: 0.85, sfx: 'fare' },
    ])],
  },
  {
    id: 'overpacked', tag: 10, name: 'Overpacked', grade: 'Do Not Return', color: '#5b4a9c',
    found: 'Left luggage, bay 10. It was smaller yesterday.',
    trick: 'Swallows stray mittens to heal, and grows twice. At full size it is a problem.',
    forms: [
      form('overpacked-1', 1450, 160, r(0.8, 1, 0.3, 1.3), [58, 130, 95], [
        { id: 'bite', name: 'Zip', kind: 'melee', clip: 'attack', type: 'damp', damage: [58, 74], range: [0, 112], cooldown: 0.6, sfx: 'bite' },
      ]),
      form('overpacked-2', 2250, 140, r(0.7, 1, 0.2, 1.2), [82, 195, 130], [
        { id: 'bite', name: 'Pack it in', kind: 'melee', clip: 'attack', type: 'damp', damage: [92, 116], range: [0, 155], cooldown: 0.75, cleave: true, sfx: 'chomp' },
      ]),
      form('overpacked-3', 3000, 110, r(0.6, 0.8, 0.1, 1.2), [104, 260, 155], [
        { id: 'bite', name: 'Excess baggage', kind: 'melee', clip: 'attack', type: 'damp', damage: [135, 170], range: [0, 200], cooldown: 0.8, cleave: true, knock: 90, heavy: true, sfx: 'chomp' },
      ]),
    ],
  },
  {
    id: 'second-chair', tag: 11, name: 'Second Chair', grade: 'Do Not Return', color: '#c4642a',
    found: 'Cello case, bolted from the inside.',
    trick: 'The case is only the first act. Break it, or wait, and the player stands up.',
    forms: [
      form('second-chair', 820, 88, r(0.7, 1, 1, 1), [58, 205, 100], [
        { id: 'bash', name: 'Case bash', kind: 'melee', clip: 'attack', type: 'crush', damage: [44, 58], range: [0, 125], cooldown: 0.8, knock: 40, sfx: 'wood' },
      ]),
      form('second-chair-open', 1400, 160, r(0.4, 0.8, 1.3, 0.8), [62, 250, 215], [
        { id: 'encore', name: 'Encore', kind: 'melee', clip: 'attack', type: 'crush', damage: [195, 240], range: [0, 290], cooldown: 2.6, cleave: true, knock: 130, heavy: true, sfx: 'bow' },
        { id: 'pluck', name: 'Pluck', kind: 'bolt', clip: 'special', type: 'static', damage: [52, 66], range: [130, 800], cooldown: 1.1, sfx: 'pluck' },
      ]),
    ],
  },
  {
    id: 'dead-air', tag: 12, name: 'Dead Air', grade: 'Do Not Return', color: '#4fdcea',
    found: 'Between stations. It has no batteries.',
    trick: 'Every few seconds it broadcasts, and the entire platform hears it.',
    forms: [form('dead-air', 2700, 66, r(1, -0.5, 0.7, 0.5), [86, 245, 210], [
      { id: 'broadcast', name: 'Broadcast', kind: 'pulse', clip: 'special', type: 'static', damage: [120, 145], range: [0, 1600], cooldown: 3.6, heavy: true, sfx: 'pulse' },
      { id: 'aerial', name: 'Aerial jab', kind: 'melee', clip: 'attack', type: 'crush', damage: [48, 62], range: [0, 230], cooldown: 0.9, sfx: 'poke' },
    ])],
  },
]

export const MITTEN: Fighter = {
  id: 'stray-mitten', tag: 0, name: 'Stray mitten', grade: 'Minor', color: '#e2574c',
  found: 'Everywhere.', trick: 'Damp, cross, and edible.',
  forms: [form('stray-mitten', 70, 135, r(1, 1, 1, 1), [26, 80, 46], [
    { id: 'slap', name: 'Damp slap', kind: 'melee', clip: 'attack', type: 'damp', damage: [5, 9], range: [0, 62], cooldown: 1.2, sfx: 'squeak' },
  ])],
}

export const byId = (id: string): Fighter => {
  const f = FIGHTERS.find((x) => x.id === id)
  if (!f) throw new Error(`No fighter called "${id}"`)
  return f
}
