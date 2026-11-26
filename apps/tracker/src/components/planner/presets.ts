/**
 * Goal presets, pure: one click sets a character goal (and, picking
 * several characters, every one of them). A preset never sets a goal below
 * where the character is now: each part is the preset's or now's, whichever
 * is higher. "Talents only" and "Level only" leave the other part at now;
 * Imaginarium Theater asks level 70/70 only (the Theater's entry level) and
 * Custom starts at now, every part set by hand: its goal is marked `unset` so
 * it waits with the goals to do instead of landing as done (the other presets
 * clear the mark). No preset touches weapons.
 *
 * The user's own presets (`planner.goalPresets` in account settings) come
 * after these: a level pair and each talent ("80 + 1/8/8"), applied by the
 * same rule, so level 1 or a talent at 1 leaves that part as it is.
 */

import type { AscensionPhase } from '@gdt/game-data'
import { normalizeLevel, type CharacterState } from '@gdt/game-data/planner-math'
import type { CharacterTarget, GoalPreset } from '@gdt/shared'
import { t } from '@/i18n'
import { newGoalId } from './goal-ids'
import { goalAtLeast } from './level-grid'

export type BuiltinPresetId = 'max' | '90-9' | '80-8' | 'talents' | 'level' | 'theater' | 'custom'
/** A built-in preset's id, or one of the user's own (`GoalPreset.id`). */
export type PresetId = string

type Talents = { auto: number; skill: number; burst: number }
const all = (n: number): Talents => ({ auto: n, skill: n, burst: n })

export interface Preset {
  id: PresetId
  label: string
  title: string
  /** The goal level (and ascension); none: now's. */
  level: { level: number; ascension: number } | null
  /** Each talent; none: now's. */
  talents: Talents | null
  /** One of the user's own (Planner settings), not built in. */
  own?: true
}

export const PRESETS: readonly (Preset & { id: BuiltinPresetId })[] = [
  {
    id: 'max',
    get label() {
      return t('planner.preset.max.label')
    },
    get title() {
      return t('planner.preset.max.title')
    },
    level: { level: 90, ascension: 6 },
    talents: all(10),
  },
  {
    id: '90-9',
    get label() {
      return t('planner.preset.level90.label')
    },
    get title() {
      return t('planner.preset.level90.title')
    },
    level: { level: 90, ascension: 6 },
    talents: all(9),
  },
  {
    id: '80-8',
    get label() {
      return t('planner.preset.level80.label')
    },
    get title() {
      return t('planner.preset.level80.title')
    },
    level: { level: 80, ascension: 5 },
    talents: all(8),
  },
  {
    id: 'talents',
    get label() {
      return t('planner.preset.talents.label')
    },
    get title() {
      return t('planner.preset.talents.title')
    },
    level: null,
    talents: all(9),
  },
  {
    id: 'level',
    get label() {
      return t('planner.preset.level.label')
    },
    get title() {
      return t('planner.preset.level.title')
    },
    level: { level: 90, ascension: 6 },
    talents: null,
  },
  {
    id: 'theater',
    get label() {
      return t('planner.preset.theater.label')
    },
    get title() {
      return t('planner.preset.theater.title')
    },
    level: { level: 70, ascension: 4 },
    talents: null,
  },
  {
    id: 'custom',
    get label() {
      return t('planner.preset.custom.label')
    },
    get title() {
      return t('planner.preset.custom.title')
    },
    level: null,
    talents: null,
  },
]

/** The preset new goals start from (the old default goal: 90, talents at least 9). */
export const DEFAULT_PRESET: BuiltinPresetId = '90-9'

/** The preset of an id among `list` (the built-in ones unless given), or null. */
export const presetById = (id: string, list: readonly Preset[] = PRESETS) =>
  list.find((p) => p.id === id) ?? null

/**
 * The level steps a preset of the user's own picks from, as every
 * character's ascension table has them (caps 20, 40, 50 … 90): level 1
 * (as now), then each cap before and after its ascension ("80", "80✦").
 */
const CAPS = [20, 40, 50, 60, 70, 80, 90] as const
export const PRESET_LEVELS: readonly { level: number; ascension: number; label: string }[] = [
  { level: 1, ascension: 0, label: '1' },
  ...CAPS.flatMap((cap, i) => [
    { level: cap, ascension: i, label: String(cap) },
    ...(i < CAPS.length - 1 ? [{ level: cap, ascension: i + 1, label: `${cap}✦` }] : []),
  ]),
]

/** A level pair as a preset shows it: "80", "80✦" once ascended at its cap. */
export function presetLevelLabel(level: number, ascension: number): string {
  return ascension > 0 && CAPS[ascension - 1] === level ? `${level}✦` : String(level)
}

/** "80/1/8/8": a preset of the user's own in the built-in ones' short form, its first name. */
export function presetShortName(p: Pick<GoalPreset, 'level' | 'ascension' | 'talents'>): string {
  const { auto, skill, burst } = p.talents
  return `${presetLevelLabel(p.level, p.ascension)}/${auto}/${skill}/${burst}`
}

/** A preset of the user's own as one to apply. */
export function ownPreset(p: GoalPreset): Preset {
  const level = presetLevelLabel(p.level, p.ascension)
  const { auto, skill, burst } = p.talents
  return {
    id: p.id,
    label: p.name,
    title: t('planner.preset.own.title', {
      level: p.level > 1 ? level : t('planner.preset.own.asNow'),
      talents: `${auto}/${skill}/${burst}`,
    }),
    level: { level: p.level, ascension: p.ascension },
    talents: { auto, skill, burst },
    own: true,
  }
}

/** A new preset of the user's own to start from (80/8/8/8), named by its shape. */
export function newOwnPreset(): GoalPreset {
  const shape = { level: 80, ascension: 5, talents: all(8) }
  return { id: newGoalId(), name: presetShortName(shape), ...shape }
}

/**
 * A preset of the user's own with its level or talents changed: a name that
 * was its short form ("80/8/8/8") follows the new shape, one typed in stays.
 */
export function reshapePreset(
  p: GoalPreset,
  shape: Partial<Pick<GoalPreset, 'level' | 'ascension' | 'talents'>>,
): GoalPreset {
  const next = { ...p, ...shape, talents: { ...(shape.talents ?? p.talents) } }
  return p.name === presetShortName(p) ? { ...next, name: presetShortName(next) } : next
}

/** The built-in presets, then the user's own. */
export const presetList = (own: readonly GoalPreset[] | undefined): Preset[] => [
  ...PRESETS,
  ...(own ?? []).map(ownPreset),
]

/**
 * The goal a preset makes for a character now at `now`, over `base` (the
 * goal's other fields: note, favourite, priority…; `active` defaults on).
 * `phases` (the character's ascension table) keeps the level pair one the
 * game allows.
 */
export function applyPreset(
  preset: Preset,
  now: CharacterState,
  base: Partial<CharacterTarget> = {},
  phases?: readonly AscensionPhase[],
): CharacterTarget {
  const pair = preset.level ?? { level: now.level, ascension: now.ascension }
  const level = phases ? normalizeLevel(phases, pair.level, pair.ascension) : pair
  const talents = preset.talents ?? now.talents
  const goal = goalAtLeast(
    {
      level: level.level,
      ascension: level.ascension,
      talents: { auto: talents.auto, skill: talents.skill, burst: talents.burst },
    },
    now,
  )
  const { unset: _unset, ...rest } = base
  return {
    ...rest,
    ...goal,
    active: base.active ?? true,
    ...(preset.id === 'custom' ? { unset: true as const } : {}),
  }
}
