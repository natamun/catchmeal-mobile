<p align="center">
  <img src="src/assets/logo.svg" alt="CatCHMeal logo" width="88">
</p>

<h1 align="center">CatCHMeal</h1>

<p align="center">
  A calorie tracker and training logbook for Android, in French.<br>
  No account, no server: everything stays on the phone.
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-green.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/Capacitor-8-119EFF?logo=capacitor&logoColor=white" alt="Capacitor 8">
  <img src="https://img.shields.io/badge/SQLite-local-003B57?logo=sqlite&logoColor=white" alt="SQLite">
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6">
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#install">Install</a> ·
  <a href="./CONTRIBUTING.md">Development</a>
</p>

---

CatCHMeal logs what you eat, scans barcodes with Open Food Facts, keeps your recipes and your shopping list, measures your real energy expenditure from your journal and weigh-ins, and recommends calories and macros for your goal. The data lives on the phone: only the barcode lookups go online.

It started from CatCHMeal, a web app built as a team for the ft_transcendence project at 42, cut down and rebuilt as a single-user phone app.

## Features

### Nutrition

- **Journal**: four sections a day (breakfast, lunch, dinner, snack), with the calorie and macro progress against the goals of that day. The day's session sits under them: a tap on an exercise shows your note, the last time and, for strength, your best set.
- **Barcode scanning**: Google's scanner reads the code, and [Open Food Facts](https://world.openfoodfacts.org) fills the food form. If the code is already in your library, the app offers the saved food instead.
- **Food library**: values per 100 g, 100 ml or per piece, with an optional portion to log by the piece ("4 biscuits"), sorted by how often you log them.
- **Meal library and quick add**: meals saved once and logged again in one go, or calories and macros typed by hand.
- **Recipes**: ingredients from the food library, steps and notes, with the calories and macros per serving and the quantities for any number of servings. A line can also be a plain text, such as "sel, poivre", counted for no calories. A recipe is logged by the serving, and an AI can improve it, write it or change it. You can adapt a recipe for one meal without changing it. The servings you do not eat wait in the "Préparé" tab of the journal picker, to log on the next days. "Cuisiner" on a recipe cooks it ahead into "Préparé".
- **Shopping list**: foods, meals and recipes added for the servings you need, the same food added up into one line, and free items. You tick the list off in the shop and share it as text.

### Body and goals

- **Weigh-ins** with body fat, fat-free mass, body water and muscle mass.
- **Measured expenditure**: your real daily expenditure, read from the last four weeks of journal and weigh-ins, and estimated until there is enough data.
- **Recommended goals**: daily calories and macros for your goal (lose fat, lose weight, maintain, build muscle) and the weekly pace you pick, the protein following your fat-free mass.
- **Target body fat**: picked by level (lean, athletic, fit), it sets your target weight.
- **Composition trend**: how your fat and fat-free mass moved since the goal began, with an alert when they go the wrong way.

### Training

- **Logbook**, kept like the food journal: strength and cardio in sets, each treadmill set at its own speed and incline, the other machines at their resistance, one session a day.
- **Training library**: your exercises and favorite sessions, each starting from its last sets.
- **Exercise sheet**: records, estimated one-rep max, progress curve, last sessions and a personal note, also shown when you log the exercise.

### Statistics

- **Summary** of the chosen period at the top: average calories against the goal, weekday against weekend, protein, weight change with its pace per week, sessions per week.
- **Charts** over a chosen period: calories, macros and body measures, with their trend.
- **Training**: sessions per week, strength and cardio.
- **AI summary**: two texts to share to an AI chat: the shown period, or a weekly review of the whole history, week by week, with each goal change and the review to make.

### And also

- **Weigh-in reminder** every Wednesday and Sunday morning, if you want it.
- **Backup and restore** in one file, saved on the phone or shared to a Drive.
- **Twelve color themes** from known palettes, such as Nord, Dracula, Gruvbox or Catppuccin.

## Install

The app is not on the Play Store. It runs on Android 7 or newer.

1. On the phone, open the [latest release](https://github.com/natamun/catchmeal-mobile/releases/latest) and download `catchmeal-<version>.apk`.
2. Open it, and allow installing apps from this source when Android asks. If Play Protect warns about an unknown app, choose to install anyway.
3. For a new version, download its APK and open it the same way: the app is updated and keeps its data. What each version changed is in [CHANGELOG.md](./CHANGELOG.md).

> [!NOTE]
> Your data lives only on the phone, and uninstalling the app deletes it. Save a backup now and then from the profile page, and share one to a Drive.

To build it from the code instead, see [CONTRIBUTING.md](./CONTRIBUTING.md).

## Built with

React 19, TypeScript, Vite, Tailwind CSS and Recharts for the interface; Capacitor 8 for Android; SQLite on the phone; Google's ML Kit for the barcodes; Vitest for the tests. How to build, develop and publish it, and how the data is stored: [CONTRIBUTING.md](./CONTRIBUTING.md).

## Credits

- Built from CatCHMeal, the ft_transcendence team project at 42, under the [MIT license](./LICENSE).
- Food product data comes from [Open Food Facts](https://world.openfoodfacts.org), a free, open and collaborative database licensed under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/).
