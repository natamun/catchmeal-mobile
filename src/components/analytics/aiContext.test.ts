import { describe, expect, it } from 'vitest';

import type { CompositionEntry } from '../../data/composition';
import type { Workout } from '../../data/types/fitness';
import type { Profile } from '../../data/types/profile';
import type { DashboardDay } from '../../data/types/stats';
import { getAge } from '../profile/bmr';
import {
  buildAiContext,
  buildAiReview,
  type AiContextInput,
} from './aiContext';

const PROFILE: Profile = {
  height: 180,
  targetWeight: 72,
  dailyCalorieGoal: 2100,
  dailyProteinGoal: 150,
  dailyCarbsGoal: 220,
  dailyFatGoal: 65,
  gender: 'MALE',
  birthDate: '1995-03-10',
  activityLevel: 'MODERATELY_ACTIVE',
  goalType: 'LOSE_FAT',
  theme: null,
  targetBodyFat: null,
  goalPace: null,
  leanLossAlert: true,
};

const EMPTY_PROFILE: Profile = {
  height: null,
  targetWeight: null,
  dailyCalorieGoal: null,
  dailyProteinGoal: null,
  dailyCarbsGoal: null,
  dailyFatGoal: null,
  gender: null,
  birthDate: null,
  activityLevel: null,
  goalType: null,
  theme: null,
  targetBodyFat: null,
  goalPace: null,
  leanLossAlert: true,
};

const TODAY = new Date(2026, 10, 6, 12);

/** A weigh-in, with its fat-free mass when the scale told it. */
const weighIn = (
  weight: number,
  loggedAt: string,
  fatFreeMass: number | null = null,
): CompositionEntry => ({ weight, bodyFat: null, fatFreeMass, loggedAt });

const day = (key: string, values: Partial<DashboardDay>): DashboardDay => ({
  day: key,
  totalKcal: null,
  totalProtein: null,
  totalCarbs: null,
  totalFat: null,
  weight: null,
  bodyFat: null,
  fatFreeMass: null,
  bodyWater: null,
  muscleMass: null,
  goalKcal: null,
  goalProtein: null,
  objective: null,
  ...values,
});

const meal = (kcal: number) => ({
  totalKcal: kcal,
  totalProtein: 140,
  totalCarbs: 200,
  totalFat: 60,
});

const build = (input: Partial<AiContextInput> = {}) =>
  buildAiContext({
    from: '2026-11-01',
    to: '2026-11-06',
    days: [],
    profile: PROFILE,
    measured: null,
    weighIns: [],
    workouts: [],
    today: TODAY,
    ...input,
  });

describe('buildAiContext', () => {
  it('describes the person by age, never by birth date', () => {
    const text = build();
    expect(text).toContain(`- Homme, ${getAge('1995-03-10')} ans, 180 cm`);
    expect(text).toContain('- Activité : Modérément actif');
    expect(text).toContain('- Objectif : Perdre du gras, poids cible 72 kg');
    expect(text).not.toContain('1995');
  });

  it('gives the latest weigh-in, even from before the period', () => {
    const text = build({
      weighIns: [
        weighIn(76, new Date(2026, 9, 20, 8).toISOString()),
        weighIn(75.2, new Date(2026, 9, 30, 8).toISOString()),
      ],
    });
    expect(text).toContain('- Dernière pesée : 75,2 kg, le 30 oct. 2026');
  });

  it('gives the body composition and the weight the target body fat sets', () => {
    const text = build({
      profile: { ...PROFILE, targetBodyFat: 15 },
      weighIns: [
        weighIn(80, new Date(2026, 9, 30, 8).toISOString(), 60),
        weighIn(79.6, new Date(2026, 10, 2, 8).toISOString()),
      ],
    });

    expect(text).toContain(
      '- Composition à la dernière mesure, le 30 oct. 2026 : 20 kg de gras (25 %), 60 kg de masse maigre',
    );
    expect(text).toContain(
      '- Objectif : Perdre du gras, masse grasse cible 15 %, soit environ 70,6 kg en gardant ma masse maigre',
    );
    expect(text).toContain(
      "- L'app recommande 2,5 g de protéines par kg de masse maigre pour cet objectif",
    );
  });

  it('counts the protein on the weight without the composition', () => {
    expect(build()).toContain(
      "- L'app recommande 2 g de protéines par kg de poids pour cet objectif",
    );
  });

  it('gives how the fat and the fat-free mass moved over the period', () => {
    const text = build({
      from: '2026-10-16',
      weighIns: [
        [16, 80, 60],
        [23, 79.6, 60.1],
        [30, 79.2, 60.2],
        [37, 78.8, 60.3],
      ].map(([day, weight, lean]) =>
        weighIn(weight, new Date(2026, 9, day, 8).toISOString(), lean),
      ),
    });

    expect(text).toContain(
      '- Gras et masse maigre sur la période, en tendance sur 4 pesées : gras −1,5 kg, masse maigre +0,3 kg',
    );
  });

  it('passes on the alert about the fat-free mass lost, unless turned off', () => {
    // 4 kg lost in 6 weeks, half of them fat-free mass.
    const weighIns = Array.from({ length: 7 }, (_, week) =>
      weighIn(
        80 - (week * 4) / 6,
        new Date(2026, 8, 25 + week * 7, 8).toISOString(),
        60 - (week * 2) / 6,
      ),
    );
    const alert =
      "- Alerte de l'app sur les dernières semaines : la masse maigre baisse vite pendant la perte de poids";

    expect(build({ weighIns })).toContain(alert);
    expect(
      build({ weighIns, profile: { ...PROFILE, leanLossAlert: false } }),
    ).not.toContain(alert);
  });

  it('gives no latest weigh-in without any', () => {
    expect(build()).not.toContain('Dernière pesée');
  });

  it('gives the goals as the ones set by the person', () => {
    expect(build()).toContain(
      '## Objectifs que je me suis fixés (par jour)\n- Actuels : 2100 kcal, 150 g de protéines, 220 g de glucides, 65 g de lipides',
    );
  });

  it('says what is missing from an empty profile', () => {
    const text = build({ profile: EMPTY_PROFILE });
    expect(text).toContain('## Profil\n- Non renseigné');
    expect(text).toContain('- Aucun objectif fixé');
  });

  it('gives the measured expenditure with what it rests on', () => {
    const text = build({
      measured: { kcal: 2450, loggedDays: 24, weighIns: 8 },
    });
    expect(text).toContain('- 2450 kcal par jour');
    expect(text).toContain('(24 jours loggés, 8 pesées)');
  });

  it('says when the expenditure cannot be measured yet, with the estimate', () => {
    const text = build({
      weighIns: [weighIn(80, new Date(2026, 10, 1, 8).toISOString())],
    });

    expect(text).toContain('- Pas encore mesurable');
    expect(text).toMatch(
      /- En attendant, l'app l'estime à \d+ kcal par jour : métabolisme de base \(Mifflin-St Jeor\) × mon niveau d'activité/,
    );
  });

  it('tells how the app measures the expenditure', () => {
    const method =
      "- Méthode de l'app : moyenne des calories loggées, moins la tendance du poids (régression sur les pesées) × 7700 kcal par kg, sur les 4 dernières semaines";

    expect(build()).toContain(method);
    expect(
      build({ measured: { kcal: 2450, loggedDays: 24, weighIns: 8 } }),
    ).toContain(method);
  });

  it('warns when the measure holds the first two weeks of the goal', () => {
    const measured = { kcal: 2900, loggedDays: 20, weighIns: 3 };
    const warning =
      "- Attention : la mesure couvre les 2 premières semaines de mon objectif (début le 20 oct. 2026), où l'eau et le glycogène perdus la font paraître plus haute qu'elle n'est";

    expect(
      build({ measured, goalStart: new Date(2026, 9, 20, 8).toISOString() }),
    ).toContain(warning);
    expect(
      build({ measured, goalStart: new Date(2026, 8, 1, 8).toISOString() }),
    ).not.toContain('Attention');
  });

  it('gives the pace aimed at in % and in kg a week', () => {
    const text = build({
      profile: { ...PROFILE, goalPace: 0.25 },
      weighIns: [weighIn(80, new Date(2026, 10, 1, 8).toISOString())],
    });

    expect(text).toContain(
      '- Objectif : Perdre du gras, poids cible 72 kg, rythme visé 0,25 % du poids par semaine, soit environ −0,2 kg par semaine',
    );
  });

  it('averages the logged days only, leaving today out', () => {
    const text = build({
      days: [
        day('2026-11-01', meal(2000)),
        day('2026-11-02', meal(1800)),
        day('2026-11-03', { weight: 75 }),
        day('2026-11-06', meal(500)),
      ],
    });
    expect(text).toContain('- Jours avec repas loggés : 2 sur 5');
    expect(text).toContain("aujourd'hui n'est pas compté");
    expect(text).toContain('- Moyenne par jour loggé : 1900 kcal');
  });

  it('compares a weekday with a weekend day when there are enough of both', () => {
    const week = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05'];
    const text = build({
      from: '2026-10-31',
      to: '2026-11-06',
      days: [
        day('2026-10-31', meal(2400)),
        day('2026-11-01', meal(2200)),
        ...week.map((key) => day(key, meal(1800))),
      ],
    });
    const fewWeekdays = build({
      from: '2026-10-31',
      days: [day('2026-10-31', meal(2400)), day('2026-11-01', meal(2200))],
    });

    expect(text).toContain(
      "- Moyenne d'un jour de semaine (lundi à vendredi) : 1800 kcal ; d'un jour de week-end (samedi et dimanche) : 2300 kcal",
    );
    expect(fewWeekdays).not.toContain('jour de week-end');
  });

  it('gives each measure from the first to the last value', () => {
    const text = build({
      days: [
        day('2026-11-01', { weight: 76.6, bodyFat: 22.1 }),
        day('2026-11-05', { weight: 75.2, bodyFat: 21.4 }),
      ],
    });
    expect(text).toContain('- Poids : 76,6 → 75,2 kg (−1,4 kg)');
    expect(text).toContain('- Masse grasse : 22,1 → 21,4 % (−0,7 %)');
    expect(text).toContain('impédancemétrie');
  });

  it('adds the weekly weight trend with enough weigh-ins', () => {
    const text = build({
      from: '2026-10-20',
      days: [
        day('2026-10-20', { weight: 77 }),
        day('2026-10-27', { weight: 76.5 }),
        day('2026-11-03', { weight: 76 }),
      ],
    });
    expect(text).toContain('tendance −0,5 kg par semaine');
  });

  it('gives no trend with too few weigh-ins or too short a span', () => {
    const fewWeighIns = build({
      days: [
        day('2026-11-01', { weight: 77 }),
        day('2026-11-05', { weight: 76 }),
      ],
    });
    const shortSpan = build({
      days: [
        day('2026-11-01', { weight: 77 }),
        day('2026-11-02', { weight: 76.8 }),
        day('2026-11-03', { weight: 76.6 }),
      ],
    });
    expect(fewWeighIns).not.toContain('kg par semaine');
    expect(shortSpan).not.toContain('kg par semaine');
  });

  it('flags a single measure as such', () => {
    expect(build({ days: [day('2026-11-02', { weight: 75 })] })).toContain(
      '- Poids : 75 kg (une seule mesure)',
    );
  });

  it('leaves out the composition note without composition', () => {
    expect(build({ days: [day('2026-11-02', { weight: 75 })] })).not.toContain(
      'impédancemétrie',
    );
  });

  it('details a short period day by day, empty days and today shown', () => {
    const text = build({ days: [day('2026-11-02', meal(1800))] });
    const rows = text
      .split('\n')
      .filter((line) => /^\| \D{3,5}\. \d/.test(line));
    expect(text).toContain('## Détail par jour');
    expect(rows).toHaveLength(6);
    expect(text).toContain('| lun. 02/11 | – | 1800 | 140 | 200 | 60 | – |');
    expect(text).toContain('| dim. 01/11 | – | – | – | – | – | – |');
    expect(text).toContain('(en cours)');
  });

  it('details a long period week by week, Monday to Sunday', () => {
    const text = build({
      from: '2026-09-01',
      to: '2026-10-31',
      days: [day('2026-09-01', meal(2000)), day('2026-09-02', meal(1800))],
    });
    const rows = text
      .split('\n')
      .filter((line) => /^\| \d{2}\/\d{2} →/.test(line));
    expect(text).toContain('## Détail par semaine');
    expect(rows).toHaveLength(9);
    expect(rows[0]).toBe(
      '| 01/09 → 06/09 | 2/6 | – | 1900 | 140 | 200 | 60 | – |',
    );
    expect(rows[1]).toMatch(/^\| 07\/09 → 13\/09 \|/);
  });

  it('asks to check the measured expenditure rather than replace it', () => {
    expect(build()).toContain(
      'Ne la remplace pas par une formule générique, mais vérifie sa cohérence',
    );
  });

  it('gives the goal of each day and its changes over the period', () => {
    const text = build({
      days: [
        day('2026-11-01', { ...meal(2000), goalKcal: 2000, goalProtein: 150 }),
        day('2026-11-04', { ...meal(1800), goalKcal: 1800, goalProtein: 150 }),
      ],
    });

    expect(text).toContain(
      "- Changements d'objectif sur la période :\n  - Jusqu'au 3 nov. 2026 : 2000 kcal, 150 g de protéines\n  - Depuis le 4 nov. 2026 : 1800 kcal, 150 g de protéines",
    );
    expect(text).toContain('| mar. 03/11 | 2000 | – |');
    expect(text).toContain('| mer. 04/11 | 1800 | 1800 |');
  });

  it('lists no change of goal when one goal held the whole period', () => {
    const text = build({
      days: [day('2026-11-01', { ...meal(2000), goalKcal: 2000 })],
    });
    expect(text).not.toContain("Changements d'objectif");
  });

  it('shows a goal changed within a week in its row', () => {
    const text = build({
      from: '2026-09-01',
      to: '2026-10-31',
      days: [
        day('2026-09-01', { ...meal(2000), goalKcal: 2000 }),
        day('2026-09-03', { ...meal(1800), goalKcal: 1800 }),
      ],
    });
    expect(text).toContain('| 01/09 → 06/09 | 2/6 | 2000 → 1800 | 1900 |');
    expect(text).toContain('| 07/09 → 13/09 | 0/7 | 1800 |');
  });

  it('ends on the question to type', () => {
    expect(build().endsWith('Ma question : ')).toBe(true);
  });

  describe('sport', () => {
    const LEG_DAY: Workout = {
      id: 1,
      performedOn: '2026-11-03',
      items: [
        {
          id: 1,
          exerciseId: 1,
          exerciseName: 'Presse à cuisses',
          kind: 'STRENGTH',
          sets: [
            { reps: 8, weightKg: 100 },
            { reps: 10, weightKg: 92.5 },
          ],
          cardioSets: [],
        },
        {
          id: 2,
          exerciseId: 2,
          exerciseName: 'Tapis de course',
          kind: 'TREADMILL',
          sets: [],
          cardioSets: [
            {
              durationMinutes: 20,
              speedKmh: 5,
              inclinePercent: 12,
              resistance: null,
            },
          ],
        },
      ],
    };
    const WEIGH_INS = [weighIn(80, new Date(2026, 10, 1, 8).toISOString())];

    it('says when there was no session', () => {
      expect(build()).toContain(
        '## Sport sur la période\n- Aucune séance sur la période',
      );
    });

    it('sums up the sessions of the period, without calories', () => {
      const text = build({ workouts: [LEG_DAY], weighIns: WEIGH_INS });

      expect(text).toContain('- Séances : 1');
      expect(text).toContain('- Cardio : 20 min');
      expect(text).toContain(
        '| mar. 03/11 | Presse à cuisses : 8×100, 10×92,5 kg ; Tapis de course : 20 min à 5 km/h, 12 % |',
      );
      // 8 × 100 + 10 × 92.5 = 1725 kg; 20 min at 5 km/h = 1.7 km, 12 % of it.
      expect(text).toContain('- Volume soulevé (répétitions × charge) : 1,7 t');
      expect(text).toContain('- Tapis : 1,7 km, 200 m de dénivelé positif');
      const sport = text.slice(
        text.indexOf('## Sport'),
        text.indexOf('## Détail'),
      );
      expect(sport).not.toContain('kcal');
    });

    it('leaves out the sessions outside the period', () => {
      const text = build({
        workouts: [{ ...LEG_DAY, performedOn: '2026-10-25' }],
      });

      expect(text).toContain('- Aucune séance sur la période');
    });

    it('warns not to add calories to a measured expenditure', () => {
      const text = build({
        workouts: [LEG_DAY],
        measured: { kcal: 2450, loggedDays: 24, weighIns: 8 },
      });

      expect(text).toContain('ne leur ajoute pas de calories');
    });

    it('gives no warning without a measured expenditure', () => {
      expect(build({ workouts: [LEG_DAY] })).not.toContain('ne leur ajoute');
    });

    it('sums up a long period week by week', () => {
      const text = build({
        from: '2026-09-01',
        to: '2026-10-31',
        workouts: [
          { ...LEG_DAY, id: 1, performedOn: '2026-09-02' },
          {
            ...LEG_DAY,
            id: 2,
            performedOn: '2026-09-04',
            items: [
              {
                ...LEG_DAY.items[0],
                sets: [{ reps: 8, weightKg: 105 }],
              },
            ],
          },
        ],
        weighIns: WEIGH_INS,
      });

      expect(text).toContain('| 01/09 → 06/09 | 2 |');
      expect(text).toContain(
        '- Charge max, de la première à la dernière séance de la période :\n  - Presse à cuisses : 100 → 105 kg',
      );
      expect(text).toContain('| 07/09 → 13/09 | 0 |');
    });
  });
});

describe('buildAiReview', () => {
  const SQUAT = (performedOn: string, weightKg: number): Workout => ({
    id: Number(performedOn.replaceAll('-', '')),
    performedOn,
    items: [
      {
        id: 1,
        exerciseId: 1,
        exerciseName: 'Squat',
        kind: 'STRENGTH',
        sets: [{ reps: 5, weightKg }],
        cardioSets: [],
      },
    ],
  });

  const review = (input: Partial<AiContextInput> = {}) =>
    buildAiReview({
      from: '2026-09-01',
      to: '2026-11-06',
      days: [],
      profile: PROFILE,
      measured: null,
      weighIns: [],
      workouts: [],
      today: TODAY,
      ...input,
    });

  it('asks for the review as a coach, with an optional question at the end', () => {
    const text = review();
    expect(text.startsWith('Tu es mon coach nutrition et entraînement.')).toBe(
      true,
    );
    expect(text).toContain('## Le bilan à faire');
    expect(text).toContain('vérifie sa cohérence');
    expect(text.endsWith('Question en plus (facultatif) : ')).toBe(true);
    expect(text).not.toContain('Ma question');
  });

  it('sums up everything since the first day', () => {
    const text = review({
      days: [
        day('2026-09-01', { ...meal(2000), weight: 84 }),
        day('2026-11-02', { ...meal(1800), weight: 81 }),
      ],
    });
    expect(text).toContain(
      '## Depuis le début (1 sept. 2026 → 6 nov. 2026, 67 jours)',
    );
    expect(text).toContain('- Moyenne par jour loggé : 1900 kcal');
    expect(text).toContain('- Poids : 84 → 81 kg (−3 kg)');
  });

  it('gives every week since the start, with its goal and its sessions', () => {
    const text = review({
      days: [day('2026-09-01', { ...meal(2000), goalKcal: 2000 })],
      workouts: [SQUAT('2026-09-02', 80), SQUAT('2026-09-04', 82.5)],
    });
    const rows = text
      .split('\n')
      .filter((line) => /^\| \d{2}\/\d{2} →/.test(line));

    expect(text).toContain(
      '| Semaine | Jours loggés | Objectif kcal | kcal | Protéines (g) | Glucides (g) | Lipides (g) | Poids moyen (kg) | Séances |',
    );
    expect(rows).toHaveLength(10);
    expect(rows[0]).toBe(
      '| 01/09 → 06/09 | 1/6 | 2000 | 2000 | 140 | 200 | 60 | – | 2 |',
    );
  });

  it('lists every change of goal since the start', () => {
    const text = review({
      days: [
        day('2026-09-01', { ...meal(2000), goalKcal: 2000, goalProtein: 150 }),
        day('2026-10-01', { ...meal(1900), goalKcal: 1900, goalProtein: 150 }),
        day('2026-11-04', { ...meal(1800), goalKcal: 1800, goalProtein: 160 }),
      ],
    });
    expect(text).toContain(
      "- Changements d'objectif depuis le début :\n  - Jusqu'au 30 sept. 2026 : 2000 kcal, 150 g de protéines\n  - Du 1 oct. 2026 au 3 nov. 2026 : 1900 kcal, 150 g de protéines\n  - Depuis le 4 nov. 2026 : 1800 kcal, 160 g de protéines",
    );
  });

  it('details the last 14 days one by one, today shown as in progress', () => {
    const text = review({
      days: [
        day('2026-10-23', meal(2500)),
        day('2026-10-24', meal(2100)),
        day('2026-11-06', meal(600)),
      ],
    });
    const rows = text
      .split('\n')
      .filter((line) => /^\| \D{3,5}\. \d/.test(line));

    expect(text).toContain('## Détail des 14 derniers jours');
    expect(rows).toHaveLength(14);
    expect(rows[0]).toMatch(/^\| sam\. 24\/10 \|/);
    expect(rows.at(-1)).toMatch(/^\| ven\. 06\/11 \(en cours\) \|/);
    expect(text).not.toContain('| ven. 23/10 |');
  });

  it('details every day of a history shorter than 14 days', () => {
    const text = review({ from: '2026-11-02' });
    expect(text).toContain('## Détail des 5 derniers jours');
  });

  it('gives the sessions of the last 14 days and the loads since the start', () => {
    const text = review({
      workouts: [SQUAT('2026-09-02', 80), SQUAT('2026-11-03', 90)],
    });

    expect(text).toContain('## Entraînement depuis le début\n- Séances : 2');
    expect(text).toContain(
      '- Charge max, de la première à la dernière séance :\n  - Squat : 80 → 90 kg',
    );
    expect(text).toContain(
      '## Séances des 14 derniers jours\n| Jour | Exercices |\n|---|---|\n| mar. 03/11 | Squat : 5×90 kg |\n',
    );
    expect(text).not.toContain('5×80');
  });

  it('says when there was no session lately', () => {
    const text = review({ workouts: [SQUAT('2026-09-02', 80)] });
    expect(text).toContain('## Séances des 14 derniers jours\n- Aucune séance');
  });
});
