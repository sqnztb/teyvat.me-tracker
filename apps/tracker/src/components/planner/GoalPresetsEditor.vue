<script setup lang="ts">
import { TALENTS, type TalentName } from '@gdt/game-data/planner-math'
import { MAX_GOAL_PRESETS, type GoalPreset } from '@gdt/shared'
import { computed, reactive, watch } from 'vue'
import { Plus, Trash2 } from 'lucide-vue-next'
import UiButton from '@/components/ui/UiButton.vue'
import UiIconButton from '@/components/ui/UiIconButton.vue'
import UiInput from '@/components/ui/UiInput.vue'
import UiSelect from '@/components/ui/UiSelect.vue'
import { t } from '@/i18n'
import NumberStepper from './NumberStepper.vue'
import { PRESET_LEVELS, newOwnPreset, reshapePreset } from './presets'

/**
 * The user's own goal presets in Planner settings: each one's name, level
 * and talents, edited in place (saved as it changes, a name when the field
 * is left), removed, or a new one added (up to MAX_GOAL_PRESETS). The goal
 * editor's "Save as preset" adds them too.
 */
const props = defineProps<{ presets: readonly GoalPreset[] }>()
const emit = defineEmits<{ change: [presets: GoalPreset[]] }>()

const full = computed(() => props.presets.length >= MAX_GOAL_PRESETS)

/** Names as typed, by preset id, until the field is left. */
const names = reactive<Record<string, string>>({})
watch(
  () => props.presets,
  (list) => {
    for (const p of list) names[p.id] = p.name
  },
  { immediate: true },
)

const levelOptions = computed(() =>
  PRESET_LEVELS.map((step, i) => ({
    value: i,
    label: step.level === 1 ? t('planner.settings.levelAsNow') : step.label,
  })),
)
/** The step a preset's level is (one between steps: the one below it). */
function levelIndex(p: GoalPreset): number {
  let found = 0
  PRESET_LEVELS.forEach((s, i) => {
    if (s.ascension < p.ascension || (s.ascension === p.ascension && s.level <= p.level)) found = i
  })
  return found
}

function replace(id: string, next: GoalPreset) {
  emit(
    'change',
    props.presets.map((p) => (p.id === id ? next : p)),
  )
}

function commitName(p: GoalPreset) {
  const name = (names[p.id] ?? '').trim().slice(0, 40)
  if (!name) names[p.id] = p.name
  else if (name !== p.name) replace(p.id, { ...p, name })
}

function setLevel(p: GoalPreset, index: number) {
  const step = PRESET_LEVELS[index]
  if (step) replace(p.id, reshapePreset(p, { level: step.level, ascension: step.ascension }))
}

function setTalent(p: GoalPreset, talent: TalentName, value: number) {
  replace(p.id, reshapePreset(p, { talents: { ...p.talents, [talent]: value } }))
}

const remove = (p: GoalPreset) =>
  emit(
    'change',
    props.presets.filter((x) => x.id !== p.id),
  )

function add() {
  if (!full.value) emit('change', [...props.presets, newOwnPreset()])
}

const talentLabel = (name: TalentName) => t(`planner.editor.talent.${name}`)
</script>

<template>
  <div class="flex flex-col gap-2">
    <p v-if="presets.length === 0" class="text-xs text-text-muted">
      {{ $t('planner.settings.noPresets') }}
    </p>
    <ul v-else class="flex flex-col gap-2">
      <li
        v-for="p in presets"
        :key="p.id"
        class="flex flex-col gap-2 rounded-lg border border-border-subtle p-2.5"
      >
        <div class="flex items-center gap-2">
          <UiInput
            v-model="names[p.id]"
            maxlength="40"
            class="min-w-0 flex-1"
            :aria-label="$t('planner.editor.presetName')"
            :placeholder="$t('planner.editor.presetName')"
            @change="commitName(p)"
            @keydown.enter="commitName(p)"
          />
          <UiIconButton
            :label="$t('planner.common.removeName', { name: p.name })"
            @click="remove(p)"
          >
            <Trash2 class="size-4" aria-hidden="true" />
          </UiIconButton>
        </div>
        <div class="flex flex-wrap items-end gap-2">
          <label class="flex flex-col gap-1">
            <span class="text-xs text-text-muted">{{ $t('planner.card.level') }}</span>
            <UiSelect
              :model-value="levelIndex(p)"
              :options="levelOptions"
              class="w-28"
              :aria-label="$t('planner.card.level')"
              @update:model-value="setLevel(p, $event)"
            />
          </label>
          <div v-for="name in TALENTS" :key="name" class="flex flex-col gap-1">
            <span class="text-xs text-text-muted" aria-hidden="true">{{ talentLabel(name) }}</span>
            <NumberStepper
              :model-value="p.talents[name]"
              :label="talentLabel(name)"
              @update:model-value="setTalent(p, name, $event)"
            />
          </div>
        </div>
      </li>
    </ul>
    <UiButton
      size="sm"
      class="self-start"
      :disabled="full"
      :title="full ? $t('planner.editor.presetsFull', { n: MAX_GOAL_PRESETS }) : undefined"
      @click="add"
    >
      <Plus class="size-4" aria-hidden="true" />
      {{ $t('planner.settings.addPreset') }}
    </UiButton>
  </div>
</template>
