# Architecture

How the app is put together, for whoever changes it. Building, commands, commit format, releases and the data model diagram are in [CONTRIBUTING.md](../CONTRIBUTING.md); this page does not repeat them.

## The layers

```
pages / components  ->  components/<feature>/api.ts  ->  src/data/<feature>.ts  ->  src/db  ->  SQLite
        ^                                                        |
        +---- hooks re-read <---- data/changes.ts (version) <----+  notifyDataChanged()
```

- **`src/db`**: knows nothing about features. `database.ts` defines the `Database` interface and a single queue: every statement runs one after the other, and `transaction()` wraps a function in BEGIN / COMMIT / ROLLBACK. `read()` runs a function's queries in one turn, without a transaction: a read made of several queries (a meal and its lines, the dashboard, the backup export) never sees a change saved between two of them. `capacitorDatabase.ts` is the phone driver, `appDatabase.ts` the singleton `getDatabase()` that opens `catchmeal`, keeps the plugin's own transactions off and runs the migrations at startup (`main.tsx`).
- **`src/data`**: one module per feature (meals, foodItems, recipes, workouts, goals, weights, shopping, backup, stats, openFoodFacts...). Pure functions that take a `Database` and return plain objects; they hold the validation, the business rules and the SQL. No React here. `src/data/types/` holds the shapes of the stored data (meals, recipes, foods, sessions, shopping, stats, profile, themes), shared by `src/data` and the screens, so `src/data` imports nothing from `components`; `data/barcode.ts` checks a barcode.
- **`components/<feature>/api.ts`**: the UI's door to `src/data`. Each function gets the database and wraps writes in `changing(...)`, which calls `notifyDataChanged()` once the write succeeds.
- **Hooks and screens**: read through `api.ts` with `useQuery`, keyed on the data version, so every mounted screen re-reads after any write.

## State

There is no store library. Three mechanisms:

- **The change bus** (`data/changes.ts` + `hooks/useDataVersion.ts`): a version number bumped by `notifyDataChanged()`, read with `useSyncExternalStore`. Coarse but simple: any write refreshes every open screen.
- **Contexts**: `ProfileProvider` (loads the profile once and blocks the render until it is read), `ToastProvider`, the flow context of `FlowLayer`.
- **localStorage**, one key only: the theme id (a startup copy of `profile.theme`, so the first frame has the right colours).

`useQuery` (`hooks/useQuery.ts`) is the one way a screen reads stored data: it reads again at each change of the version (or once, with `live: false`, for a picker), keeps the last value while it reads again, and gives `data`, `isLoading`, `hasError` and `retry`; `useListQuery` gives `items` instead, empty until read. Its reads go through `readShared` (`hooks/sharedReads.ts`): the screens asking for the same key at the same version share one read, and a screen opened later shows the value at once. `hooks/stored.ts` names the shared lists (`STORED.foods`, `STORED.workouts`...), so the journal, the tabs and the flow pages read each list once per change; a screen that needs several lists at once reads them together through `readShared` (the journal's foods, recipes and batches). The journal shows the goals of the day shown: `goalsOn` (`data/goals.ts`) picks them from `STORED.goalHistory` (`listGoalHistory` in `data/profile.ts`), where every change of one of the four goals adds a row. `useDailyMeals` keeps its own cache of days with `hooks/dayLoader.ts`, prefetches the days before and after, and reads the shown day again when a change comes while it is read.

## Screens and navigation

- `App.tsx` declares the routes. The 5 tabs (Home, Food, Fitness, Stats, Profile) have routes whose element is `null`: `components/layout/AppLayout.tsx` draws them itself as a swipeable carousel (`useSwipeTabs`). Tabs are lazy-loaded, stay mounted once shown, and off-screen tabs are `inert`; all are prepared 300 ms after start. Each tab's scroller carries `data-tab-scroller`: `useHideOnScroll` (`hooks/useHideOnScroll.ts`, rule in `hooks/scrollReveal.ts`) uses it to hide the tabs of the food page while the list scrolls down, and `Nav` scrolls it to the top on a tap on the tab already shown.
- Flow pages (journal add, training add, library meal, favorite session, recipe view, edit and cook, shopping add) render through `<Outlet>` inside `FlowLayer`, an overlay above the tabs, with `FlowHeader`. Editing a row of the journal or an exercise of the day's session is not a page: it opens a bottom sheet (`JournalLineSheet`, `ExerciseGymSheet`). A library meal (`/food/meal/:mealId`) or a favorite session (`/fitness/session/:templateId`, `TemplatePage` and `TemplateForm`, with its exercises reordered by drag) is a page, not a dialog; both go through `layout/LibraryItemPage`, which shows the spinner, the load error or the item gone, and keeps the item the page opened on while it slides away. `FlowFooter` sticks the totals, an error and the save button to the bottom of such a page.
- `routing/paths.ts` holds every path (`PATHS`); `routing/navigation.ts` has `useGoBack`. The Android back button is handled in `native/androidBackButton.ts`.

## Shared UI pieces

In `components/ui/`:

- **`Card`**: the one card of the app (frame, padding, optional title and action, ruled header, `flush` for edge-to-edge lists). It replaces `ListCard`, `SummaryCard` and the recipe card.
- **`EditableList`**: the items of a meal or a session being edited, one line each (name, quantity, kcal). A tap opens an `ItemSheet` with the controls (stepper, sets). Rows have no trailing chevron, as in `ExerciseList`. The list itself never moves, unless `onMove` is given: then each row has a drag handle and reorders through `SortableList` (the session being logged, a favorite session). A screen can also pass its own rows (the recipe form's ingredients and sections).
- **`ItemSheet`** (`ui/`): the bottom sheet of one item of a list, on `BottomSheet`: the full name, a trash that asks twice (`ConfirmRemoveButton`), the live kcal and macros, then the controls passed as children. Used by `EditableList`, `JournalLineSheet` and `ExerciseGymSheet`.
- **`SortableList`**: drag-and-drop reordering built on `@dnd-kit`, by a handle so scrolling still works. It reports `(from, to)`; the caller owns the order and saves the positions. Used by `EditableList` and the recipe steps and ingredients.
- **`SheetSection`**: one part of a sheet or a dialog: a small accent title, an optional `info` (an `InfoBubble`) right after it, then the content. The title row keeps one height with or without a bubble. `htmlFor` makes the title a `<label>`. `SHEET_BODY_CLASS` is the column of sections, with one gap between them (also used by the editor sheet of `TrainingDayReview` and by `ExerciseGymSheet`). Used by the food, exercise and recipe sheets and forms.
- **`Textarea`**: the twin of `Input` for long text (the exercise note, the recipe fields and its import). It grows with its text up to a limit, then scrolls. Its border turns red when `data-invalid` is true.
- **`ListRow`** and `ListRows`: one row of the library lists (foods, meals, recipes, exercises, favorites): a title on one line, an accent subtitle, a `leading` and a `trailing` part, rows striped one in two. With `onClick` alone the whole row is the button; with an `action` too, the button stops before it. `children` show under the row (an unfolded content). `MacroTrail` is the end of a food, meal or recipe row: the macro badges on a wide screen only (the list is an `@container`), then the calories.
- **`ListStatus`**: what sits above the rows of a library list in a card: loading, the load error with its retry, the empty library, and a search without result. That one names the query and the filters and offers to clear them through `onClear`.
- **`IconButton`**: the round 44 px icon button, with a `label` for screen readers and a `muted` or `strong` tone. Used by `BaseDialog`, `BottomSheet`, `FlowHeader`, `SearchPicker`, `SearchInput`, `MacroSearchBar`, `CalendarHeader` and `ActionMenu`.
- **`RemoveIconButton`**: the small grey cross that removes a line at once (a set, a recipe section or step, a shopping line). It turns red while pressed. A whole item of a meal or a session uses `ConfirmRemoveButton`.
- **`FieldIconButton`**: the square outlined icon button beside a field, 48 px high like an `Input`, with a `label` for screen readers. Dimmed while the field is empty. Used by the barcode scan and lookup (`BarcodeField`) and by the shopping add line.
- **`buttonStyle.ts`**: the class strings of the buttons. `PRIMARY_BUTTON_CLASS` is the full-width action. `SECONDARY_BUTTON_CLASS` and `DANGER_BUTTON_CLASS` are outlined buttons that share a row; `COMPACT_BUTTON_CLASS` and `COMPACT_DANGER_BUTTON_CLASS` are their narrow twins for three or more short buttons on one line (the shopping list). All four are built from the same parts. `STEP_BUTTON_CLASS` is the filled step button beside a value (`QuantityStepper`, the recipe servings). `TAP_ROW_CLASS` is a row that answers a tap; `INSET_ROW_CLASS` adds a negative margin so the pressed background frames the text inside a padded card or sheet (`WeighInList`, `SearchPicker`, `EditableList`, `TrainingDayCard`).
- **`PageLoading`** (in `Card.tsx`, next to `CardLoading`): the spinner of a flow page while it loads. Used by the recipe, library meal and favorite session pages.
- **`DaySection`** (`home/`): one section of the journal's day, a meal or the session: title, "+", a spinner while the day loads, then its rows and, for a meal, a totals row (macros and kcal, dashed line). Used by `DailyMealList` and `TrainingDayCard`, which only build the rows.
- **`ExerciseGymSheet`** (`fitness/`): a bottom sheet on `ItemSheet`, opened by a tap on an exercise of the journal's session card (`home/TrainingDayCard`). It shows the exercise's note (`ExerciseNotes`), its last time before that day and, for strength, its best set, then the day's sets to change ("Enregistrer la séance") or the exercise to remove. The stats and curves stay in the fitness tab.
- **`JournalLineSheet`** (`home/`): opened by a tap on a food row of the journal. It changes the row's quantity or removes it. There is no save button: closing the sheet in any way saves a changed quantity. It goes through `replaceLoggedLines` in `data/meals.ts`: one row is its lines (the same food logged twice is one row), the other lines keep their values, and a meal left empty is deleted.
- **`useAnnounceSave`** (`fitness/`): the toast of a saved session, shared by `TrainingDayReview` and `ExerciseGymSheet`: new records with a trophy, else a message. `newRecords` in `records.ts` counts the day being saved in its history, so saving the same load again sets no record.
- **`ActionMenu`**: a ⋯ button that opens a bottom sheet of actions. `BaseDialog` uses it for its secondary actions, and the recipe page for duplicate and delete (delete lives on the read page, no longer on the edit page).
- **`StatTile`**: a small label and value tile, shared by the exercise sheet and the food sheet (`food/FoodSheet.tsx`, usage from `listFoodUsage` in `data/foodItems.ts`).
- **`MacroSearchBar`** and `macroFilter.ts`: search, macro filters and sort for the food, meal and recipe lists. `macroFilter.ts` also holds `boundsOf` and `isFiltered`, tested in `macroFilter.test.ts`. `BY_FREQUENCY` sorts by how often an item was logged over the last 90 days; the bar offers it only when `canSortByFrequency` is true (the food lists of the Food tab and of the journal picker, which load `listFoodUsage`).
- **`BottomSheet`** gives its content `SheetCloseContext` (`ui/sheetContext.ts`). `QuantityStepper` uses it: when the back button puts the keyboard away while a value is typed (`useBlurOnKeyboardClose`, given an `onDismiss`), it closes the sheet it is in. On touch screens the browser focus ring is removed (`index.css`).
- **`ConfirmRemoveButton`**: a trash that asks twice. The first tap arms it as "Retirer ?", the second confirms, and it calms down after 3 s.
- **`SearchPicker`**: a field that opens a full-screen search of a library, in a native `<dialog>` fading in (so the Android back button closes it). The field is at the top and the results under it, out of the keyboard's way. A tap adds a result and the search stays open; items already added are checked and pulse on each pick. A caller can pass `countOf` to show a ×n counter (the recipe form uses it), and `renderExtra`, which gets a close function, to add a row above the results (the recipe form's "Ajouter « … » en texte"). It replaces `DropdownPanel`, and `@radix-ui/react-popover` is no longer a dependency.
- **`AiCard`**: the card shared by the stats and the recipe screens for the "Ask an AI" text: one share button per text, through Android's share sheet (no copy button). The text is passed as a function, built only on the tap.
- **`MacroSummary`** is built from `MacroBadges` (the three macros) and `KcalPill` (the calories), which can be used alone.

## Example: logging a meal

1. `/home/add/:mealType?date=` opens `JournalAddPage`, then `DailyMealPicker`, then `DailyMealReview`, which only adds (or `QuickAddDialog`).
2. Saving calls `meal/api.ts` `createMeal`, which runs `changing(meals.createMeal(await getDatabase(), input))`.
3. `data/meals.ts` validates, then in one transaction computes each line's kcal and macros, inserts the meal and its lines, and reads the meal back.
4. `notifyDataChanged()` bumps the version; mounted hooks re-read, `useDailyMeals` clears its cache.
5. A toast shows and the flow closes.

## Database

- Migrations: an inline array in `db/migrations.ts`, versioned with `PRAGMA user_version`, one transaction per step (V1 to V18 today). Append a new step; never edit a shipped one, phones already ran it. `db/migrations.test.ts` checks the upgrade path.
- Tables are `STRICT` with `CHECK` constraints, so a bad value fails in SQLite too.
- Plugin traps (`@capacitor-community/sqlite` on Android): a COMMIT that fails leaves the transaction open in SQLite while the plugin forgets it, and every later transaction is refused until restart. So a rule must make its own statement fail before COMMIT (no deferred foreign keys). The plugin also rewrites DELETE into soft deletes when a table has `last_modified` / `sql_deleted`, splits scripts on ";\n" and strips `--` comments.
- Backup: `data/backup.ts` exports and restores every table in its own JSON format; a new table or column must be added there (format 14 today: the batches, their totals, the text lines).

## Batches and leftovers

- `data/batches.ts` stores a batch: a recipe cooked once, with a copy of its ingredients and servings (`batch`, `batch_ingredient`) and its kcal and macros, stored when it is cooked (V17), so batches are read from these columns and a later edit of a food leaves them unchanged. `createBatch` runs inside the transaction of the journal save or of `cookRecipe`; it flags the batch `adapted` when the servings or ingredients differ from the recipe. `listLeftovers` returns the batches not discarded with servings left (servings minus the sum of `meal_item.batch_id` quantities, computed, not stored). `checkBatchServings` refuses a line that takes more than what is left. `discardBatch` deletes a batch nothing was logged from, and marks the others `discarded`.
- `data/meals.ts` creates a batch when a journal line has a recipe with `adapted`, or when a recipe is logged for fewer servings than cooked, so the rest becomes a leftover.
- `LeftoverList` (in `components/home`) is the "Préparé" tab of `LibraryPicker`, shown only in the journal (`withLeftovers`). A leftover picked there becomes a draft through `newLeftoverDraft`.
- `CookEditor` (in `components/recipe`) edits the servings and ingredients for one time. It serves two places: the adapt sheet of a recipe line in the journal, and the page `/food/recipe/:recipeId/cook` (`PATHS.recipeCook`, rendered by `RecipePage`) that cooks a recipe ahead.
- Drafts of a recipe (`meal/draft.ts`) carry three optional fields: `batch` (the leftover they take from, whose totals and servings count), `adapted` (the `CookInput` of this time and its totals) and `max` (the most servings the line can take: what is left, or what was cooked). Steppers and typed values stay within `max`. `mergeItems` adds two lines only when they share the same batch and neither is adapted.

## Outside calls

- **Open Food Facts**: `data/openFoodFacts.ts` reads `world.openfoodfacts.org/api/v3.4/product/{barcode}` with an injected HTTP client. On the phone it is `native/nativeHttp.ts` (CapacitorHttp, 5 s timeouts), because a browser `fetch` cannot set the `User-Agent` OFF requires. Limit: 15 product reads per minute per IP. When a scanned or looked-up barcode is already in the library, `FoodItemForm` offers the saved food first, before any lookup.
- **"Ask an AI"**: no API call. `recipe/recipePrompt.ts` and `analytics/aiContext.ts` build a text prompt, sent to Android's share sheet through `ui/AiCard`. `aiContext.ts` has two builders: `buildAiContext` (the shown period) and `buildAiReview` (the whole history week by week, the last 14 days day by day, the goal history, a weekly review request, then an optional question). Both give each day's goal and every goal change, and ask the AI to check the measured expenditure. The recipe prompt ends on the user's question, the goal being context only. A recipe can also come back from the AI: `recipe/recipeImport.ts` writes the recipe as JSON (`formToJson`, ingredients by their library id, each with its optional `section`) and `parseRecipeImport` reads the AI's answer, refusing unknown foods, bad quantities and servings. A line written as a text (a recipe or batch line with a `label`, no food, no quantity, V18) counts for no calories: the recipe form adds it from the ingredient search (`TextDraft`, `kind: 'text'`), edited in place, with at least one food required; the shopping list takes it as a free text, once each (`addFoodsToShopping` takes `{ label }` lines); the prompt lists it and the JSON carries it as `{ "text", "section" }`. `RecipeImportCard` pastes the recipe into the recipe form (a list of `IngredientLine`, each a food draft, a text or a section title), which the user still saves.
- **Barcode scanning**: `native/barcodeScanner.ts` calls `@capacitor-mlkit/barcode-scanning`, which opens Google's full-screen scanner (EAN and UPC only). No camera permission is needed. The scanner module is downloaded by Google Play services (`barcode_ui` declared in the manifest); if it is missing, `ScannerNotReadyError` tells the user to retry. `hooks/useHasCamera` shows the scan button only when the phone supports it.

## Tests

- Colocated `*.test.ts`, default Node environment (no vitest config); `make test` gives their number.
- `src/test/nodeDatabase.ts` wraps Node's `node:sqlite` (`:memory:`) in the same `createDatabase`, so `src/data` runs its real SQL in tests.
- Not tested: the Capacitor driver, most of `src/native`, the `api.ts` files, the React hooks (their pure parts are: swipe, the two-tap button, the day loader, the shared reads), and no React component tests. UI is checked by hand on the phone.

## Dev app and real app

Same appId, split by build type in `android/app/build.gradle`: debug adds `.debug` and its own name ("CatCHMeal dev"), so both live side by side with separate data. `versionCode` comes from `package.json` (1.2.3 gives 10203). The release is signed only if `catchmeal-release.jks` and `.password` exist at the root (symlinks to OneDrive).

## Icon and splash

`src/assets/logo.svg` is the logo shown in the app (the apple traced from a drawing, the Swiss badge drawn geometrically: square 392, cross in the flag's proportions); `assets/logo.svg` is the same logo in a square viewBox.

The launcher icon is an adaptive icon (`mipmap-anydpi-v26/ic_launcher*.xml`): a white background colour, a vector foreground and a vector monochrome layer for themed icons (`drawable/ic_launcher_foreground.xml`, `drawable/ic_launcher_monochrome.xml`, the cross cut out of the badge). The logo is 56 dp tall in the 108 dp canvas, raised 1.9 dp, halfway to its visual centre, so it stays inside the 66 dp safe circle. Vectors keep it sharp on the Android 12+ splash screen, which draws the launcher icon large. The PNGs left (`ic_launcher.png` and `ic_launcher_round.png` for Android 7, `splash.png` for Android 11 and below) are renders of the logo with the same placement; `drawable/ic_stat_catchmeal.xml` is the logo in white for the status bar.

## Known debt

- **Inverted imports**: some hooks of `src/hooks` import from `components/*` (their `api.ts`).
- **Decimals handled in four places** (`data/validation.ts`, `utils/decimals.ts`, `meal/draft.ts`, `recipe/recipeForm.ts`), all from the one `MAX_DECIMALS` of `utils/decimals.ts`. The forms take their other limits from `src/data` (`FOOD_LIMITS`, `RECIPE_LIMITS`, `SET_LIMITS`, the name lengths), where the same numbers refuse a bad save.
- **Hooks split** between `src/hooks` and feature folders (`recipe/useRecipeEditor.ts`, `analytics/useChartTooltip.ts`).
- **Large files**: `analytics/aiContext.ts` and `food/FoodItemForm.tsx`.
