# Brief for Claude: build a Bar Finch staff app for the food menu

You have been given the Bar Finch **wine** staff app as a working example. The task is to build a sister app for the **food** menu, with the same look, structure and way of working, for the same floor team. Read this brief first, then read the code it points to. Keep anything that already works, and change only what needs to be food-specific.

The live wine app is at https://7shb49djdk-spec.github.io/finch-wine/ and the code is public at https://github.com/7shb49djdk-spec/finch-wine. This folder is a copy of that code.

## What the wine app is

- A phone app for front-of-house staff. It's a static Progressive Web App, written in plain HTML, CSS and JavaScript with no framework and no build step in the browser. It's hosted free on GitHub Pages. Staff add it to their home screen, and it works offline once opened.
- It has two halves, switched at the top:
  - **Info**, a searchable bible:
    - every item with prices, a one-line "Sell it", a tasting note, food matches, the story, the producer and how it's made;
    - a by-the-glass quick list;
    - a "Guests" page that maps what guests say to what to offer;
    - reference pages (service, styles, grapes, glossary).
  - **Training**:
    - short courses with lessons, each with a quiz (80% to pass);
    - practice quizzes generated from the live list;
    - flashcards with spaced repetition.
  - Progress is stored in localStorage on each phone.
- When a new version is uploaded, phones show "The wine list has been updated. Reload".

## How the code is organised

| File | What it does | Reuse for food? |
|---|---|---|
| `index.html` | Shell: masthead with the Info/Training switch, tab bar, `#main`, toast | Yes; change the titles |
| `css/app.css` | House style: forest green `#294D3D`, off-white `#F3F4F0`, Poppins, letterspaced "BAR FINCH" wordmark | Yes, as is |
| `js/app.js` | The whole app (~750 lines). Hash routes with hyphens (`#info`, `#info-wine-w013`, `#train-lesson-basics-five`). Pages: `winesPage`, `winePage`, `glassPage`, `guestsPage`, `refPage`, `coursesPage`, `lessonPage`, `lessonQuizPage`, `quizPage`, `cardsPage`. Shared quiz engine: `quizBody`, `opts`. Flashcards use Leitner boxes. | Yes; rename wine → dish and rework the page bodies |
| `js/data.js` | **Generated.** One `window.FINCH = {...}` object holding every item and all guide and training text | Regenerate |
| `sw.js` | Service worker, cache-first. `VERSION` must change on every release, or phones never update. The build script bumps it automatically. | Yes, as is |
| `manifest.webmanifest`, `icons/`, `fonts/` | Install metadata, icons, Poppins (OFL licence) | Yes; change the name to "Finch Food" |
| `.nojekyll` | Empty file. Without it, GitHub Pages runs its own site builder and can fail. | Keep it |
| `tools/build_data.py` | Turns source data and hand-written content into `js/data.js`. Runs **checks**, and refuses to build if the content contradicts the data. | Yes; the pattern matters most |
| `tools/wines_*.py` | Hand-written staff notes per item: short name, Sell it, taste, story, making, a fact | Replace with `dishes_*.py` |
| `tools/content_guide.py` | The Guests steering rows, service steps, glossary | Rewrite for food |
| `tools/content_training.py` | The courses: lessons as cards, plus a quiz per lesson | Rewrite for food |
| `tools/content_bible.json` | Per item: food matches, style profile, ABV, source URLs | Replace with per-dish data |

On the wine side, prices and what's on the list come from Simon's Cellar Book, a tool built inside Claude. For food, the source of truth will be whatever the kitchen keeps: the menu, the dish specs and the allergen matrix. **Ask for these first.**

## Suggested shape for the food app

- **Info:**
  - **Dishes:** search and filter by section (snacks, small plates, mains, sides, desserts), by dietary label (V, VG, can be made GF) and **by allergen ("show me everything without nuts")**.
  - **Dish page:**
    - the menu wording;
    - Sell it, in one line;
    - what's on the plate;
    - how it's made, in front-of-house language;
    - where the key ingredients come from;
    - **allergens**, from the kitchen matrix;
    - what can and can't be changed;
    - which wines go with it (link to the wine app: `https://7shb49djdk-spec.github.io/finch-wine/#info-wine-<id>`);
    - timing and pacing notes.
  - **Allergen grid:** the 14 UK allergens against every dish, the food version of the by-the-glass list.
  - **Guests:** "something light", "vegetarian", "for the table", "quick before the theatre", "no dairy" → what to offer.
  - **Reference:** kitchen terms and techniques, ingredient glossary, how sharing and course pacing work.
- **Training:** tasting basics for food, techniques used on the menu, key ingredients, the cuisines and regions behind the dishes, and an **allergen course**. Only teach what's relevant to the menu.

## Rules that must carry over

1. **Allergens are safety-critical.**
   - Take allergen data only from the kitchen's own matrix. Never infer it from a recipe or research, and never fill a gap with a guess.
   - Every dish page and the allergen grid must say: "Always confirm allergens with the kitchen before ordering." State its date and source.
   - Add a build check that refuses to build if any dish has no allergen entry.
   - Add a second check: refuse if the dish text names an ingredient that implies an allergen the matrix doesn't list (for example butter, cream or cheese without milk; pesto or praline without nuts; soy sauce without soya; anchovy without fish). Flag these to the owner rather than silently fixing them.
   - The allergen quiz should require 100%, not 80%.
2. **The site is public.** GitHub Pages sites can be opened by anyone with the link. Never include costs, gross profit, supplier prices or terms, stock or anything else commercial. Provenance stories ("our beef is from …") are fine if the venue is happy for guests to hear them. Ask before naming suppliers.
3. **Write for the floor team.** Use British English. Plain, specific descriptions, with no marketing language ("exquisite", "a symphony of"). Keep "Sell it" to one honest line a waiter can say out loud.
4. **The owner's calls win.** If the chef describes a dish differently from a source, use the chef's version. When research is thin or uncertain, flag it to the owner instead of filling the gap.
5. **Don't use "manager" in staff text.** Write "Ask Simon", or whichever name the owner gives.
6. **Build checks are the safety net.** For every fact that appears in two places (price in text and data, allergen in text and matrix, a dish named in a lesson but no longer on the menu), add a `need(...)` check in `build_data.py`, so a menu change can't leave stale text behind.

## How to work

1. Collect the source material: the current menu, dish specs or recipes, the allergen matrix, the prices, and the chef's own descriptions. Ask what's confidential.
2. Write the per-dish notes in `tools/dishes_*.py`, in the same field pattern as `wines_*.py`.
3. Adapt `build_data.py`, then generate `js/data.js`.
4. Adapt `app.js`: rename and rework the pages, keeping the router, the quiz and flashcard engines, the toast and the service-worker logic.
5. Test at phone width (390 × 844) with headless Chromium/Playwright:
   - every route;
   - every lesson quiz played through;
   - no duplicate quiz options;
   - no console errors;
   - no horizontal overflow;
   - light and dark mode.
6. Hand over a zip to upload to a **new** GitHub repository (for example `finch-food`), with Pages switched on (Settings → Pages → deploy from branch `main`, folder `/root`).

## Publishing and updating (what we learned the hard way)

- Upload the *contents* of the app folder, not the folder itself. `index.html` must sit at the top level of the repository, or the site returns a 404.
- Upload everything in **one commit**. Several quick commits make GitHub cancel the earlier deploys, and that looks as though nothing changed.
- The Mac hides `.nojekyll`. If it's missing, create it on GitHub: Add file → Create new file, name it `.nojekyll`, leave it empty, commit.
- Check the Actions tab for a green tick. Deploys take 1–5 minutes.
- Phones update the next time the app is opened online: the update bar appears, staff tap Reload. If not, they close the app fully and reopen it. Progress is kept.
- To check what is live, open `<site>/sw.js` and read the `VERSION` line.
