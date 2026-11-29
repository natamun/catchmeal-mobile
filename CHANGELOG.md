# Changelog

What changed in each version of CatCHMeal, the latest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the version numbers follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.16.0] - 2026-11-29

### Added

- A recipe can hold a line written as a text, such as « sel, poivre », counted for no calories: type it in the ingredient search, then « Ajouter en texte ». It goes to the shopping list as a free text, and to the AI with the recipe.
- A tap on the tab already shown in the tab bar brings its page back to the top.

### Changed

- The back button that puts the keyboard away after typing a quantity in a sheet closes the sheet too, the value kept.
- A row of the journal is saved as soon as its sheet closes, however it closes, without an « Enregistrer » button.
- The tabs of the food page hide while a list scrolls down and come back as soon as it scrolls up, and another tab opens at the top of its list.

### Fixed

- The journal shows the goals of the day shown, as they were that day, instead of today's goals.
- A protein, carbs or fat goal changed alone is kept in the goal history.
- A leftover keeps the calories of the day it was cooked when one of its foods is edited later.

## [0.15.1] - 2026-11-25

### Changed

- The journal, the fitness tab and the favorite sessions read a long history of sessions about fifteen times faster.
- After a save, each list is read once for all the tabs instead of once per tab, and a recipe, a library meal or a favorite session opens at once when its lists are already read.
- Restoring a backup sends its rows to the database a few hundred at a time instead of one by one.
- The calorie and protein bars fill in one movement, the part past the goal gliding with the rest instead of appearing at once.
- Changing the day in the journal crossfades the meals and the session while their cards glide to their new height, instead of flashing the whole day.
- Changing the period of the stats keeps the summary and the charts in place: the figures change and the bars glide to their new height, without a skeleton or a flash.
- The calorie chart says « Par jour » or « Moyenne par semaine » under its legend, so its title stays on one line.

### Fixed

- A day, a recipe or a session read while a change was being saved could show a meal without its foods, or lines without their sets; a backup made at that moment could not be restored.
- The journal could keep showing a day as it was before a change saved while that day was being read, until the next change.

## [0.15.0] - 2026-11-23

### Changed

- The recommended calories follow the chosen pace even under the basal metabolic rate, with a warning, instead of stopping at it.
- The measured expenditure needs 6 weigh-ins over the four weeks instead of 3, for a steadier measure.
- The weigh-in reminder comes on Wednesday and Sunday at 8:00, for enough weigh-ins to measure the expenditure.
- « Comment c'est calculé » shows each step from the expenditure to the goals, its figure beside how it is found.
- The goal card opens on the progress: the start, current and target weights side by side with their body fat, the bar, then what is left and the date it should be reached; the fat and fat-free mass moved since the start are no longer shown, the lean mass alert still reads them.
- The target body fat field of the goals shows only the percentage once chosen; its level stays in the list.
- The goal and its pace are chosen in « Modifier les objectifs », now in three sections (Objectif, Cible, Par jour), with what they give per week and per day and a button to take the recommended goals; the card shows the goal in force beside its title.

### Fixed

- The expenditure is measured once the weigh-ins span two weeks of calendar days, even when the last one is typed earlier in the day than the first.
- The change of fat and fat-free mass counts the weigh-in made just before the goal was set, and its two weeks in calendar days.

## [0.14.0] - 2026-11-22

### Added

- The AI card in Stats offers a full review beside the period shown: the whole history week by week, the last 14 days day by day, and the weekly review to make, ready for a new chat.

### Changed

- The AI cards have one share button per text instead of Copy and Share: Android's share menu sends it to an AI app or copies it.
- The text for the AI gives the goal in force each day and every change of goal, and asks to check the measured expenditure rather than take it as given.
- Scanning or looking up a barcode already in the library offers that food (its sheet, or adding it to the recipe) instead of filling the form from Open Food Facts.

### Fixed

- The weigh-in reminder shows the app's icon in the status bar again after an update, instead of a white and blue rectangle.
- The goal's starting weight is the weigh-in made just before the goal began, no longer a later one that can be heavier.
- The stats start at the first day with a meal, a weigh-in or a session: the days before the app was used no longer show as gaps nor lower the averages.

## [0.13.0] - 2026-11-18

The servings of a recipe not eaten at once kept in a "Préparé" tab, recipes adapted for one meal, and recipes cooked ahead.

### Added

- A recipe eaten in part leaves its other servings in a new "Préparé" tab of the journal picker, to log on the next days or remove once they will not be eaten.
- A recipe added to the journal can be adapted for this time only, its ingredients and servings changed without touching the recipe.
- A "Cuisiner" button on a recipe cooks it ahead: all its servings, adapted or not, go to "Préparé".

### Fixed

- The quick add's category can be changed again: picking breakfast instead of dinner no longer puts the section back and empties the calories typed.

## [0.12.0] - 2026-11-14

Foods and exercises of the journal edited from their sheet, each meal's totals, and a calorie chart that leaves the day in progress out.

### Changed

- The journal has no pencil any more: tapping a food opens its sheet, to change its quantity and save it, or remove it. The other foods of the meal keep their values.
- Tapping an exercise of the day's session opens a sheet from the bottom with its note, the last time and the best set, then its sets of the day to change and save, or the exercise to remove.
- The weigh-in line of the journal's summary is as tall as a meal's title line.
- Each meal of the journal shows its macros and calories on a total line under its foods, and its rows are a little taller to tap.

### Fixed

- Saving a session again with the same loads no longer announces a new record each time.
- A sheet swiped down closes in one move, without coming back up for an instant first.
- The calorie chart of the stats leaves today, not over yet, out of a week's average and ends that week on the day before, like the summary above it. Today's own bar is paler and marked "en cours", and a period of today alone no longer says that no meal was logged.

## [0.11.0] - 2026-11-12

A note on each exercise, favorite sessions on a page of their own, and lists, buttons and deletes that look and behave the same everywhere.

### Added

- Each exercise has a personal note, written straight in its sheet and in the sheet of the session being logged, saved as you type and carried by the backup.
- A library meal and a favorite session can be duplicated from the "⋯" menu of their page, like a food or a recipe.
- A favorite session opens on a page of its own, like a library meal: its exercises move by their handle, and each one's sheet recalls the last time and its note.
- The exercises of a session being logged move by their handle.
- Tapping an exercise of the day's session on the journal opens what to see at the gym: its note, the time before and the best set.

### Changed

- While logging a session, each exercise's row shows its number of sets instead of a figure that read like repetitions.
- The food and exercise sheets share one spacing between a title and its content and between sections, and every text area has the look of the other fields.
- List rows no longer end with an arrow: the exercise list and the items of a meal or a session being edited open on a tap, like the other lists.
- Deleting a food, an exercise, a weigh-in or a recipe takes a second tap on "Supprimer", which turns into "Confirmer ?", instead of a confirmation window. A double tap too fast does not delete.
- A library meal and a favorite session are deleted from the "⋯" menu of their page, with the same second tap, like a recipe.
- Library list rows are a little lower, and as tall in every list.
- A search that finds nothing names the text and the filters, and clears them in one tap.
- The crosses that remove a set, a recipe section or step, or a shopping line look the same and show a background while pressed.
- The servings buttons of a recipe look like the quantity buttons: larger, and easy to see in the dark themes.
- The buttons beside a field (scanning or looking up a barcode, adding a shopping line) share one look, as tall as the field.

## [0.10.0] - 2026-11-12

A new look and easier editing: pages of their own for editing, sheets from the bottom for dates and choices, recipes in sections and written with an AI, and foods sorted by how often they are logged.

### Added

- Dates are picked in a calendar sheet from the bottom, in the theme's colours.
- Options are picked in a sheet from the bottom instead of a small list, the quick add category included.
- A search clears with one tap.
- A confirmation appears when exercises are added to a session.
- The AI summary compares a weekday with a weekend day, and its weekly detail runs Monday to Sunday, like the charts.
- A journal section, a library meal and the day's session are edited on a page of their own, the totals and the save button kept at the bottom.
- Foods and exercises are added from a full-screen search that stays open, those already added checked.
- A recipe is written or changed with an AI: the editor copies it as JSON with the food library, and imports the AI's answer into the form, the foods missing from the library listed.
- A food is duplicated from its ⋯ menu: the new food form opens filled with a copy, without the barcode.
- A recipe's ingredients move by dragging their handle.
- A recipe's ingredients can be split into named sections, such as « Poulet » and « Sauce »: in the editor, on the recipe, in the text for an AI and in the backup. The same food can go in two sections, and the search counts it (×2).
- Tapping a food opens its sheet: its calories and macros on one line, how often it was logged and the latest log. The food lists start with the foods logged most in the last 90 days, and the sort offers « Les plus loggés ».

### Changed

- A new logo: the apple keeps its flowing line and the cross becomes a Swiss flag. The app icon shows it larger, and sharp on the launch screen.
- The top of Home gathers the day's calories, macros and weight in one block. The bars take the theme's accent and stop sharply at the goal once it is passed.
- A dialog's delete moved into a ⋯ menu, apart from its close button.
- Save buttons name what they save.
- The interface speaks impersonally.
- Quantity steps read -10, -1, +1 and +10.
- Titles and labels are no longer in capitals.
- Calories in lists are plain text, without a pill.
- Barcodes are scanned with Android's own scanner, full screen: it opens at once on the rear camera and asks no camera permission.
- The recipe sent to an AI asks no questions of its own: it gives the goal for context only and ends on « Ma question : », like the stats.
- Restaurer, Vider and the recipe trash are red.
- Recipe steps are aligned left, with balanced lines and more space.
- A search finds each typed word in the name or the brand, in any order and without accents: « frite coop » finds Frites from Coop, « mure » finds Mûre.
- The buttons in dialog and page headers are larger, and the pill tabs react to a touch.
- The top of Stats sums up the period in one block: the average calories against the goal, a weekday against a weekend day, the protein against the goal, the weight from the first to the last weigh-in with its pace per week, and the sessions per week. The Sport tiles are gone.
- The Stats period fits on one row, its dates written 13/10.
- The Évolution chart no longer blows a few hundred grams up to its full height.
- Behind a dialog the page is only dimmed, no longer blurred, so a picker opens over it without stuttering.
- Every card shares one padding and one title style, the titles of Stats and Profile included.
- The items of a meal, a recipe or a session being edited take one line each. A tap opens a sheet with the item's calories and macros, live, its quantity and a trash that asks twice.
- The serving card of a recipe has its title, the calories beside it and the macros under it.
- The Profile is two blocks. The body block shows the latest weigh-in, then rows to the weigh-in history and to the profile (gender, age, height, activity). The goal block picks the goal in full width and the pace as pills with its kg per week, opens on what is left to lose or gain with a bar from the start to the target and its date, and folds how the goals are computed. The target and the daily goals are edited in their own dialog.
- A weigh-in opens with a tap on its row; it shows its date, weight and body fat on one line.
- The sessions chart is lower, shows from three weeks on, groups two weeks per bar when they do not fit, and follows the finger like the calorie chart.
- An exercise's sheet shows its best set, such as 10×110 kg, instead of an estimated 1RM that read low on sets not taken to failure. Its explanations open from an info icon right after the Repères title.
- Recipe steps move by dragging their handle instead of with arrows.
- The buttons that add a step, a section or the recipe to the shopping list take the whole width.
- A search result pulses as it is added.
- A recipe's duplicate and delete sit in a ⋯ menu beside its pencil; its edit page no longer deletes.
- A library meal opens with a tap on its row, without a pencil. The food and meal lists no longer fold their macros under a row: a food's are in its sheet, a meal's on its page.
- In an exercise's sheet, the best set comes before the record, which now sits beside the volume.

### Fixed

- A touch on a card's button or row shows clearly in dark themes too.
- The new food dialog fits on the screen without scrolling, its save button no longer cut.
- The picker's Suivant bar stays at the bottom, even with a short list.
- The servings stepper stays on the Ingrédients line.
- The journal's date picker stretches to the quick add button.
- A dialog no longer shows a focus ring around its close button when it opens.
- A weekly calorie bar covers its calendar week, Monday to Sunday: a forgotten day no longer stretches it, and its detail says how many days were logged.
- A touch on the Évolution chart picks the point under the finger, not always the same one.
- Every chart date reads 06/11: the calorie and Évolution charts wrote 06-11.
- A dialog's title and close button stay in place while its content scrolls, and a long dialog no longer runs under the status bar.
- A long recipe category, such as « Accompagnement », no longer overflows: the category takes a whole row, and a choice too long for its field ends with « … ».

## [0.9.3] - 2026-11-09

### Added

- Cardio is logged in sets, like strength: each treadmill set has its own duration, speed and incline, and the other machines an optional resistance. The sessions logged so far become one set each.
- A recipe can be sent to an AI chat, by copy or share, with your goal and daily targets, to get its opinion and an improved version.

### Changed

- A favorite session starts its cardio from the last time, like its strength, instead of holding its own duration, speed and incline.

## [0.9.2] - 2026-11-09

### Fixed

- Saving a new food from the food page: since 0.9.1, the form closed and said the food was saved, but nothing was stored.
- A confirmation shown right after another one disappeared before its 3 seconds.

## [0.9.1] - 2026-11-09

### Added

- **Recipes**: ingredients from the food library, cooking, numbered steps and notes, a category and a preparation time. A recipe shows its calories and macros per serving and its quantities for any number of servings, and keeps the screen on while you cook. It can be duplicated into a variant, and is logged in the journal by the serving.
- **Shopping list**, in a fourth tab of the food page: foods, meals and recipes added for the servings you need, the same food added up into one line, and free items. You tick it off in the shop and share it as text. A recipe adds its ingredients from its own page.
- Quantities can be typed on the keyboard, beside their buttons.
- The recipe list filters by category.

### Changed

- The range sliders of the filter panel are smoother, with larger handles.
- The legend of the macro colors moved from its bubble to the filter panel.
- Every search shows the same short placeholder.
- A confirmation can be swiped away.

## [0.9.0] - 2026-11-08

The first version, used as the daily app.

### Added

- Food journal of four sections a day, with the calorie and macro progress.
- Barcode scanning with Open Food Facts.
- Food library, with an optional portion to log by the piece, a meal library and quick add.
- Weigh-ins with body fat, fat-free mass, body water and muscle mass.
- Energy expenditure measured from the journal and the weigh-ins.
- Daily calories and macros recommended for the goal and the weekly pace, a target body fat, and the composition trend with its alert.
- Training logbook: strength sets and cardio, exercise library, favorite sessions, and exercise sheets with records and progress.
- Statistics over a chosen period, and a summary to paste into an AI chat.
- Weigh-in reminder, backup and restore in one file, and twelve color themes.
