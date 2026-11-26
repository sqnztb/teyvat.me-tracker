import { decodePlanner } from '@gdt/game-data'
import plannerJson from '@gdt/game-data/data/planner.json'
import type { PlannerFile } from '@gdt/game-data/format'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PRESET,
  PRESETS,
  PRESET_LEVELS,
  applyPreset,
  newOwnPreset,
  ownPreset,
  presetById,
  presetList,
  presetShortName,
  reshapePreset,
} from '../presets'
import { levelGrid } from '../level-grid'
import { defaultCharacterTarget } from '../model'

const planner = decodePlanner(plannerJson as unknown as PlannerFile)
const phases = planner.characters.get('Bennett')!.ascension
const preset = (id: string) => presetById(id)!

const now = { level: 70, ascension: 4, talents: { auto: 6, skill: 9, burst: 8 } }

describe('goal presets', () => {
  it('sets level and talents, never below now', () => {
    expect(applyPreset(preset('max'), now, {}, phases)).toEqual({
      level: 90,
      ascension: 6,
      talents: { auto: 10, skill: 10, burst: 10 },
      active: true,
    })
    expect(applyPreset(preset('80-8'), now, {}, phases)).toEqual({
      level: 80,
      ascension: 5,
      talents: { auto: 8, skill: 9, burst: 8 },
      active: true,
    })
    const high = { level: 90, ascension: 6, talents: { auto: 10, skill: 10, burst: 10 } }
    expect(applyPreset(preset('80-8'), high, {}, phases)).toMatchObject({
      level: 90,
      ascension: 6,
      talents: { auto: 10, skill: 10, burst: 10 },
    })
  })

  it('leaves the other part at now for "Talents only" and "Level only"', () => {
    expect(applyPreset(preset('talents'), now, {}, phases)).toMatchObject({
      level: 70,
      ascension: 4,
      talents: { auto: 9, skill: 9, burst: 9 },
    })
    expect(applyPreset(preset('level'), now, {}, phases)).toMatchObject({
      level: 90,
      ascension: 6,
      talents: now.talents,
    })
  })

  it('asks 70/70 for the Imaginarium Theater and nothing for Custom', () => {
    const low = { level: 40, ascension: 1, talents: { auto: 1, skill: 4, burst: 2 } }
    expect(applyPreset(preset('theater'), low, {}, phases)).toMatchObject({
      level: 70,
      ascension: 4,
      talents: low.talents,
    })
    expect(applyPreset(preset('theater'), now, {}, phases)).toMatchObject({
      level: 70,
      ascension: 4,
    })
    expect(applyPreset(preset('custom'), low, {}, phases)).toMatchObject({
      level: 40,
      ascension: 1,
      talents: low.talents,
    })
  })

  it('marks a Custom goal unset (not done), and the other presets clear the mark', () => {
    const custom = applyPreset(preset('custom'), now, {}, phases)
    expect(custom.unset).toBe(true)
    expect(applyPreset(preset('max'), now, custom, phases).unset).toBeUndefined()
    expect(applyPreset(preset('custom'), now, { note: 'x' }, phases)).toMatchObject({
      note: 'x',
      unset: true,
    })
  })

  it("keeps the goal's own fields and its paused state", () => {
    const base = { note: 'C2 first', favorite: true, priority: 3, active: false }
    expect(applyPreset(preset('max'), now, base, phases)).toMatchObject(base)
  })

  it('starts new goals where the old default did', () => {
    const fresh = { level: 1, ascension: 0, talents: { auto: 1, skill: 1, burst: 1 } }
    expect(applyPreset(preset(DEFAULT_PRESET), fresh, {}, phases)).toEqual(
      defaultCharacterTarget(fresh),
    )
    expect(applyPreset(preset(DEFAULT_PRESET), now, {}, phases)).toEqual(
      defaultCharacterTarget(now),
    )
  })

  it('has the seven presets, ids unique', () => {
    expect(PRESETS.map((p) => p.label)).toEqual([
      'Max',
      '90/9/9/9',
      '80/8/8/8',
      'Talents only',
      'Level only',
      'Imaginarium Theater',
      'Custom',
    ])
    expect(presetById('nope')).toBeNull()
  })
})

describe("the user's own presets", () => {
  const own = {
    id: 'abc123',
    name: 'Support',
    level: 80,
    ascension: 5,
    talents: { auto: 1, skill: 8, burst: 8 },
  }

  it('sets each talent on its own, never below now', () => {
    expect(applyPreset(ownPreset(own), now, {}, phases)).toEqual({
      level: 80,
      ascension: 5,
      talents: { auto: 6, skill: 9, burst: 8 },
      active: true,
    })
    const fresh = { level: 1, ascension: 0, talents: { auto: 1, skill: 1, burst: 1 } }
    expect(applyPreset(ownPreset(own), fresh, {}, phases)).toMatchObject({
      level: 80,
      ascension: 5,
      talents: { auto: 1, skill: 8, burst: 8 },
    })
  })

  it('leaves level 1 as now, and clears a Custom mark', () => {
    const talentsOnly = { ...own, level: 1, ascension: 0 }
    const custom = applyPreset(preset('custom'), now, {}, phases)
    const made = applyPreset(ownPreset(talentsOnly), now, custom, phases)
    expect(made).toMatchObject({ level: 70, ascension: 4 })
    expect(made.unset).toBeUndefined()
  })

  it('come after the built-in ones, found by id', () => {
    const list = presetList([own])
    expect(list.map((p) => p.id)).toEqual([...PRESETS.map((p) => p.id), 'abc123'])
    expect(presetById('abc123', list)).toMatchObject({ label: 'Support', own: true })
    expect(presetById('abc123')).toBeNull()
    expect(presetList(undefined)).toEqual([...PRESETS])
  })

  it('are named by shape: 80/1/8/8, 80✦ once ascended', () => {
    expect(presetShortName(own)).toBe('80/1/8/8')
    expect(presetShortName({ ...own, ascension: 6 })).toBe('80✦/1/8/8')
    expect(newOwnPreset()).toMatchObject({ name: '80/8/8/8', level: 80, ascension: 5 })
    expect(newOwnPreset().id).toMatch(/^[a-z0-9]{6,32}$/)
  })

  it('keep a typed name when reshaped, a short-form one follows', () => {
    const named = reshapePreset(own, { talents: { ...own.talents, burst: 10 } })
    expect(named).toMatchObject({ name: 'Support', talents: { auto: 1, skill: 8, burst: 10 } })
    const short = { ...own, name: '80/1/8/8' }
    expect(reshapePreset(short, { level: 90, ascension: 6 })).toMatchObject({
      name: '90/1/8/8',
      level: 90,
      ascension: 6,
    })
  })

  it("pick levels from every character's ascension table", () => {
    expect(PRESET_LEVELS.map((s) => [s.level, s.ascension, s.label])).toEqual(
      levelGrid(phases).map((s) => [s.level, s.ascension, s.label]),
    )
  })
})
