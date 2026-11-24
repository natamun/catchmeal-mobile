import { useState, type RefObject } from 'react';

import {
  goalPaceOf,
  PACES,
  type GoalType,
  type Recommendation,
} from '../../data/goals';
import type { Profile, UpdateProfileInput } from '../../data/types/profile';
import { useFormValidation } from '../../hooks/useFormValidation';
import {
  hasTooManyDecimals,
  parseDecimal,
  TOO_MANY_DECIMALS,
  WHOLE_NUMBER_ONLY,
} from '../../utils/decimals';
import { failureMessage } from '../../utils/failureMessage';
import { formatKg } from '../../utils/format';
import { BaseDialog } from '../ui/BaseDialog';
import { PRIMARY_BUTTON_CLASS } from '../ui/buttonStyle';
import { FieldError } from '../ui/FieldError';
import { LABEL_CLASS } from '../ui/fieldStyle';
import { Input } from '../ui/Input';
import { PillTabs } from '../ui/PillTabs';
import { SelectDropdown } from '../ui/SelectDropdown';
import { updateProfile } from './api';
import { bodyFatOptions } from './bodyFatLevels';
import { GOAL_TYPE_OPTIONS } from './goalTypes';
import { formatMeasure } from './measures';

interface Props {
  dialogRef: RefObject<HTMLDialogElement | null>;
  /** Changes with each opening, so the form starts from the saved profile. */
  openCount: number;
  profile: Profile;
  /** The goal and pace in force, chosen or suggested. */
  goalType: GoalType;
  pace: number;
  /** What a goal and a pace would give, or null without a recommendation. */
  previewGoal: (
    goalType: GoalType,
    pace: number,
  ) => (Recommendation & { weeklyKg: number }) | null;
  onUpdate: (partial: Partial<Profile>) => void;
}

type Field =
  | 'targetWeight'
  | 'dailyCalorieGoal'
  | 'dailyProteinGoal'
  | 'dailyCarbsGoal'
  | 'dailyFatGoal';

interface FormState extends Record<Field, string> {
  /** '' for none: the target weight typed is then the target. */
  targetBodyFat: string;
}

/** Allowed range of each daily goal. */
const GOAL_LIMITS = [
  { field: 'dailyCalorieGoal', min: 500, max: 10000, unit: 'kcal' },
  { field: 'dailyProteinGoal', min: 10, max: 500, unit: 'g' },
  { field: 'dailyCarbsGoal', min: 10, max: 2000, unit: 'g' },
  { field: 'dailyFatGoal', min: 10, max: 1000, unit: 'g' },
] as const;

const DAILY_FIELDS = [
  { field: 'dailyCalorieGoal', label: 'Calories (kcal)', example: '2000' },
  { field: 'dailyProteinGoal', label: 'Protéines (g)', example: '120' },
  { field: 'dailyCarbsGoal', label: 'Glucides (g)', example: '230' },
  { field: 'dailyFatGoal', label: 'Lipides (g)', example: '65' },
] as const;

const text = (value: number | null) =>
  value?.toString().replace('.', ',') ?? '';

const toForm = (profile: Profile): FormState => ({
  targetBodyFat: profile.targetBodyFat?.toString() ?? '',
  targetWeight: text(profile.targetWeight),
  dailyCalorieGoal: text(profile.dailyCalorieGoal),
  dailyProteinGoal: text(profile.dailyProteinGoal),
  dailyCarbsGoal: text(profile.dailyCarbsGoal),
  dailyFatGoal: text(profile.dailyFatGoal),
});

/** Target weight and goals within their limits; goals as whole numbers. */
function validate(form: FormState): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  if (form.targetWeight && !form.targetBodyFat) {
    const w = parseDecimal(form.targetWeight);
    if (w === null || isNaN(w)) errors.targetWeight = 'Valeur invalide';
    else if (w < 20 || w > 500) errors.targetWeight = 'Entre 20 et 500 kg';
    else if (hasTooManyDecimals(form.targetWeight))
      errors.targetWeight = TOO_MANY_DECIMALS;
  }
  for (const { field, min, max, unit } of GOAL_LIMITS) {
    if (!form[field]) continue;
    const value = parseDecimal(form[field]);
    if (value === null || isNaN(value)) errors[field] = 'Valeur invalide';
    else if (!Number.isInteger(value)) errors[field] = WHOLE_NUMBER_ONLY;
    else if (value < min || value > max)
      errors[field] = `Entre ${min} et ${max} ${unit}`;
  }
  return errors;
}

/** A section of the dialog, in the accent. */
function SectionTitle({ children }: { children: string }) {
  return <h4 className="text-base font-semibold text-theme-500">{children}</h4>;
}

/**
 * The goal and its weekly pace, with what they give before saving; the target
 * (a body fat share or a weight); the daily goals. Only what changed is saved.
 */
export function GoalDialog(props: Props) {
  return (
    <BaseDialog dialogRef={props.dialogRef} title="Mes objectifs">
      <GoalForm key={props.openCount} {...props} />
    </BaseDialog>
  );
}

function GoalForm({
  dialogRef,
  profile,
  goalType: savedType,
  pace: savedPace,
  previewGoal,
  onUpdate,
}: Props) {
  const [goalType, setGoalType] = useState(savedType);
  const [pace, setPace] = useState(savedPace);
  const paces = [...PACES[goalType]].sort((a, b) => a - b);
  const preview = previewGoal(goalType, pace);
  const {
    form,
    setForm,
    handleFocus,
    handleBlur,
    handleChange,
    isInvalid,
    errorMessage,
    attemptSubmit,
  } = useFormValidation<FormState>(() => toForm(profile), validate);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const isComputed = form.targetBodyFat !== '';

  async function handleSave() {
    if (!attemptSubmit()) return;

    const input: UpdateProfileInput = {};
    if (goalType !== savedType) input.goalType = goalType;
    if (pace !== savedPace) input.goalPace = pace;
    // A target body fat sets the target weight: the one typed waits, unchanged.
    const targetWeight = parseDecimal(form.targetWeight);
    if (!isComputed && targetWeight !== (profile.targetWeight ?? null))
      input.targetWeight = targetWeight;
    const targetBodyFat = isComputed ? Number(form.targetBodyFat) : null;
    if (targetBodyFat !== profile.targetBodyFat)
      input.targetBodyFat = targetBodyFat;
    for (const { field } of DAILY_FIELDS) {
      // An emptied field sends null, which clears the goal.
      const value = parseDecimal(form[field]);
      if (value !== (profile[field] ?? null)) input[field] = value;
    }

    if (Object.keys(input).length === 0) {
      dialogRef.current?.close();
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      onUpdate(await updateProfile(input));
      dialogRef.current?.close();
    } catch (err) {
      setSaveError(failureMessage(err, 'Erreur lors de la sauvegarde'));
    } finally {
      setSaving(false);
    }
  }

  // The daily goals take the recommended ones of the goal and pace chosen.
  const fillRecommendation = () => {
    if (!preview) return;
    setForm((previous) => ({
      ...previous,
      dailyCalorieGoal: String(preview.kcal),
      dailyProteinGoal: String(preview.protein),
      dailyCarbsGoal: String(preview.carbs),
      dailyFatGoal: String(preview.fat),
    }));
  };

  const numberField = (
    field: Field,
    id: string,
    label: string,
    example: string,
  ) => {
    const disabled = field === 'targetWeight' && isComputed;
    return (
      <div key={field} className="relative flex flex-col justify-end gap-1">
        <label htmlFor={id} className={LABEL_CLASS}>
          {label}
        </label>
        <Input
          id={id}
          type="text"
          inputMode="decimal"
          placeholder={disabled ? 'Calculé' : `Ex : ${example}`}
          disabled={disabled}
          value={disabled ? '' : form[field]}
          onChange={(e) => handleChange(field, e.target.value)}
          onFocus={() => handleFocus(field)}
          onBlur={() => handleBlur(field)}
          data-invalid={isInvalid(field)}
        />
        <FieldError message={errorMessage(field)} />
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-2">
        <SectionTitle>Objectif</SectionTitle>
        <SelectDropdown
          title="Objectif"
          value={goalType}
          options={GOAL_TYPE_OPTIONS}
          onChange={(value) => {
            const type = value as GoalType;
            setGoalType(type);
            // A pace the new goal does not offer gives way to its default.
            setPace(goalPaceOf(type, pace));
          }}
        />
        {paces.length > 1 && (
          <PillTabs
            name="pf-goal-pace"
            options={paces.map((option) => ({
              value: String(option),
              label: `${option.toLocaleString('fr-FR')} %`,
            }))}
            value={String(pace)}
            onChange={(value) => setPace(Number(value))}
            fill
          />
        )}
        {preview && goalType !== 'MAINTAIN' && (
          <p className="-mt-1 text-xs text-theme-600">
            ≈ {formatKg(preview.weeklyKg)} kg par semaine ·{' '}
            {formatMeasure(preview.kcal, 'kcal')} par jour
          </p>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <SectionTitle>Cible</SectionTitle>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col justify-end gap-1">
            <label htmlFor="pf-target-body-fat" className={LABEL_CLASS}>
              Masse grasse
            </label>
            <SelectDropdown
              id="pf-target-body-fat"
              value={form.targetBodyFat}
              options={bodyFatOptions(
                profile.gender,
                form.targetBodyFat ? Number(form.targetBodyFat) : null,
              )}
              onChange={(v) => setForm((p) => ({ ...p, targetBodyFat: v }))}
            />
          </div>
          {numberField('targetWeight', 'pf-target-weight', 'Poids (kg)', '70')}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <SectionTitle>Par jour</SectionTitle>
          {preview && (
            <button
              type="button"
              onClick={fillRecommendation}
              className="tap-area relative -mr-2 cursor-pointer rounded-lg px-2 py-1 text-sm font-medium text-theme-500 transition-colors hover:bg-theme-100"
            >
              Reprendre les recommandés
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-4">
          {DAILY_FIELDS.map(({ field, label, example }) =>
            numberField(field, `pf-${field}`, label, example),
          )}
        </div>
      </section>

      {saveError && <p className="text-xs text-red-500">{saveError}</p>}

      <button
        type="button"
        onClick={() => void handleSave()}
        disabled={saving}
        className={PRIMARY_BUTTON_CLASS}
      >
        {saving ? 'Enregistrement...' : 'Enregistrer les objectifs'}
      </button>
    </div>
  );
}
