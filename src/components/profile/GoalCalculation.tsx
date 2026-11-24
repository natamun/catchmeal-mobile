import { ChevronDown, TriangleAlert } from 'lucide-react';

import { KCAL_PER_KG_GAINED, KCAL_PER_KG_LOST } from '../../data/goals';
import { formatKg } from '../../utils/format';
import { formatMeasure } from './measures';
import { ACTIVITY_OPTIONS } from './profileOptions';
import type { Goals } from './useGoals';

type Calculation = NonNullable<Goals['calculation']>;

const number = (value: number) => value.toLocaleString('fr-FR');
const signedKcal = (kcal: number) =>
  `${kcal > 0 ? '+' : kcal < 0 ? '−' : ''}${formatMeasure(Math.abs(kcal), 'kcal')}`;

/** One step of the calculation: what it is, its figure, how it is found. */
interface Step {
  label: string;
  value: string;
  method: string;
  /** The step the others lead to. */
  isResult?: boolean;
}

function stepsOf(calc: Calculation): Step[] {
  const activity =
    ACTIVITY_OPTIONS.find((option) => option.value === calc.activityLevel)
      ?.label ?? 'activité inconnue';
  const expenditure: Step = calc.measured
    ? {
        label: 'Dépense mesurée',
        value: formatMeasure(calc.expenditure, 'kcal'),
        method: `Moyenne des calories loggées sur ${calc.measured.loggedDays} jours, corrigée par la tendance du poids sur ${calc.measured.weighIns} pesées (${KCAL_PER_KG_LOST} kcal par kg).`,
      }
    : {
        label: 'Dépense estimée',
        value: formatMeasure(calc.expenditure, 'kcal'),
        method: `Métabolisme de base (${formatMeasure(calc.bmr, 'kcal')}, ${
          calc.bmrOnLeanMass
            ? 'calculé sur la masse maigre'
            : 'calculé sur le poids, la taille et l’âge'
        }) × ${number(calc.activityFactor)} pour « ${activity} ». Mesurée sur le journal dès 14 jours loggés et 6 pesées sur 2 semaines.`,
      };

  const losing =
    calc.goalType === 'LOSE_FAT' || calc.goalType === 'LOSE_WEIGHT';
  const pace: Step =
    calc.goalType === 'MAINTAIN'
      ? {
          label: 'Maintien',
          value: formatMeasure(0, 'kcal'),
          method: 'Les calories égalent la dépense.',
        }
      : {
          label: losing ? 'Déficit' : 'Surplus',
          value: signedKcal(calc.delta),
          method: `${number(calc.pace)} % du poids par semaine, soit ${formatKg(Math.abs(calc.weeklyKg))} kg. Un kg ${
            losing
              ? `perdu vaut ${KCAL_PER_KG_LOST} kcal`
              : `pris vaut ${KCAL_PER_KG_GAINED} kcal`
          }, réparties sur 7 jours.`,
        };

  return [
    expenditure,
    pace,
    {
      label: 'Calories',
      value: formatMeasure(calc.kcal, 'kcal'),
      method: 'La dépense, plus le déficit ou le surplus.',
      isResult: true,
    },
    {
      label: 'Protéines',
      value: formatMeasure(calc.protein, 'g'),
      method: `${number(calc.proteinPerKg)} g par kg de ${
        calc.proteinOnLeanMass ? 'masse maigre' : 'poids'
      } (${formatKg(calc.proteinBaseKg)} kg).`,
    },
    {
      label: 'Lipides',
      value: formatMeasure(calc.fat, 'g'),
      method: '25 % des calories, au moins 0,8 g par kg de poids.',
    },
    {
      label: 'Glucides',
      value: formatMeasure(calc.carbs, 'g'),
      method: 'Le reste des calories.',
    },
  ];
}

/**
 * How the recommended goals are found, folded: each step on its row, its
 * figure on the right and how it is found under it, from the expenditure and
 * the deficit or surplus of the pace to the calories, then the macros; with
 * the warnings that go with it.
 */
export function GoalCalculation({
  calculation,
  notes,
}: {
  calculation: Calculation;
  notes: (string | null)[];
}) {
  const steps = stepsOf(calculation);
  const warnings = notes.filter((note): note is string => note !== null);

  return (
    <details className="group -mx-2">
      <summary className="flex h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-2 text-sm font-medium text-theme-500 transition-colors hover:bg-theme-100 [&::-webkit-details-marker]:hidden">
        <span className="flex-1">Comment c'est calculé</span>
        <ChevronDown className="h-4 w-4 text-theme-600 transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-3 px-2 pb-2">
        <ol className="flex flex-col divide-y divide-theme-100">
          {steps.map((step) => (
            <li key={step.label} className="flex flex-col gap-1 py-3">
              <div className="flex justify-between gap-3 text-sm tabular-nums">
                <span
                  className={
                    step.isResult
                      ? 'font-semibold text-theme-800'
                      : 'text-theme-800'
                  }
                >
                  {step.label}
                </span>
                <span
                  className={`text-right font-semibold ${
                    step.isResult ? 'text-accent-2' : 'text-theme-800'
                  }`}
                >
                  {step.value}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-pretty text-theme-600">
                {step.method}
              </p>
            </li>
          ))}
        </ol>
        {warnings.map((warning) => (
          <p
            key={warning}
            className="flex gap-2 text-sm leading-relaxed text-pretty text-theme-700"
          >
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-theme-600" />
            {warning}
          </p>
        ))}
      </div>
    </details>
  );
}
