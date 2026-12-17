import * as A from './fighters-a.mjs'
import * as B from './fighters-b.mjs'
export const roster = {
  clasp: A.clasp, 'ten-past': A.tenPast, ferrule: A.ferrule, 'no-such-address': A.noSuchAddress, 'padlock-nine': A.padlockNine, 'spare-key': A.spareKey,
  'last-slide': B.lastSlide(false), 'last-slide-hot': B.lastSlide(true), 'lullaby-box': B.lullabyBox, 'running-fare': B.runningFare,
  'overpacked-1': B.overpacked(1), 'overpacked-2': B.overpacked(2), 'overpacked-3': B.overpacked(3),
  'second-chair': B.secondChair(false), 'second-chair-open': B.secondChair(true), 'dead-air': B.deadAir, 'stray-mitten': B.strayMitten,
}
