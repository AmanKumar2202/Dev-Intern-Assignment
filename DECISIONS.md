# Human Decision Notes

Complete this file yourself after you finish the code and tests.

Do not ask an AI agent to draft this file. Short, plain, imperfect writing is
preferred over polished generic text. We may ask you about any answer here
during review.

## 1. What I changed

- Bug 1:- In src/theme/ThemeProvider.tsx the layers array was built as [semantic, globalTokens, ...extraLayers]. Since mergeEmitted performs Object.assign from left to right, globalTokens overwrites the brand-tinted grays from the semantic layer. So I flipped the order to [globalTokens, semantic, ...extraLayers] so semantic wins.

- Bug 2:- Firstly, in src/components/molecules/molecules.css , the CSS variable was spelled --ev-card-selected-boder and missed the r in the variable. And, CSS silently ignores unknown variables so the ring didn't paint. Secondly, the file src/libraries/volt/index.ts did not have the molecule.css included in the cssFiles array, meaning that the CSS contract check never checked this file.

- Bug 3:- In src/composer/codegen.ts, when building fixture import lines, the loop did pack.fixtures[fixtureNames[0]] for every fixture name — meaning all fixtures got attributed to the first fixture's source module. SAMPLE_TARIFF_NOTES (from ../components/tariffs) was being imported from ../components/data instead. I fixed it by grouping fixtures into a map by source module first, then emitting one import line per module.

- Bug 4:- ThemeProvider uses useState lazy initializer to call loadPersisted. But useState only runs the initializer once — on mount. When you switch libraries, the props change but the component stays mounted, so the old library's in-memory state sticks. So I added key={\prism-ui-theme:${library.id}}into both src/main.tsx and src/composer/main.tsx. This makes React fully unmount and remount the provider on every library switch, so that useState re-runs loadPersisted with the new library's key.

## 2. Evidence I used

| File or command | What I learned |
|---|---|
|src/tokens/emit.ts - mergeEmitted | It uses Object.assign, so last layer overcomes but the order matters |
|src/theme/ThemeProvider.tsx | The [semantic,globalTokens], globalTokens was getting overwritten by the semantic layer |
|src/components/molecules/molecules.css | The CSS variable was spelled --ev-card-selected-boder and missed the r in the variable |
|src/libraries/volt/index.ts | The molecule.css was not included in the cssFiles array, so it was not checked |
|src/libraries/volt/composer/codegen.ts | The SAMPLE_TARIFF_NOTES was not being imported from ../components/data instead from ../components/tariffs |
|src/composer/codegen.ts | It used pack.fixtures[fixtureNames[0]] for all names, and not each name's own key |
|src/libraries/volt/composer/seed.ts | The PricinTable contains notes: true in the Station detail screen.Therefore, Bug-3 was reproducible from the default seed |
| src/theme/ThemeProvider.tsx| TheThemeProvider uses useState lazy initializer to call loadPersisted. But useState only runs the initializer once — on mount. When you switch libraries, the props change but the component stays mounted, so the old library's in-memory state sticks |
| npm test | All 4 bugs existed while tests were running |



## 3. A suggestion I rejected or narrowed

My first instinct for Bug #4 was to add a useEffect that resets brand and appearance state when storageKey changes:
useEffect(() => {
  const p = loadPersisted(storageKey, legacyStorageKeys, defaultPreset);
  setBrand(p.brand);
  setAppearance(p.appearance);
}, [storageKey]);
This seems correct but it's actually not. Since the useEffect hook executes after the rendering phase, that results in one render cycle where the component paints with the older library's state and the new library's token. This will result in a flash effect and may also cause the wrong CSS variables to be applied for just one render cycle.
The key prop technique ensures that React unmounts and mounts again so that there is never any rendering with mismatched states. I got proof of this when looking into how React deals with keys. When keys change, React considers it as a whole new component and does not update at all.

## 4. Verification

Paste the exact commands you personally ran and their result.

npm test        #286 passed(286) - 0 failed
npm run build     # tsc --noEmit + vite build, exit code 0

Note - The test count went from 278 to 286 since the 8 extra test were the regression tests I added, one block per bug

## 5. Remaining risk

This approach re-mounts the ThemeProvider on every library change, and it also wipes out any transient UI state contained within it. It should be fine for the workbench, but I would want to confirm that the brand panel doesn’t somehow close or get reset during the interaction. I would test this: Customize Volt > Change to Atlas > Change back to Volt > See if the behavior of the brand panel state (open / closed, active tab) makes sense or not.

## 6. How I directed the investigation

For Bug 2, my first console said "nothing in the console". My initial assumption was that the token wasn't defined. So I started looking in src/tokens/component.ts for a missing card.selected-border token. But the token was there. I redirected to look at the CSS itself: searched for selected in molecules.css and saw boder instead of border. Then I searched why the contract test hadn't caught it. So I searched the cssFiles array in volt/index.ts and found molecules.css was simply absent from the list. Two jumps were required – the typo and the lack of testing. If only the token model and CSS had been checked, then only the first reason could be identified, but not the second one.

## 7. Test-suite audit

Answer the four questions in Part 2 of `TASK.md`.

**7a. How many of the 278 tests would fail if the thing they test were broken?**
I'd estimate around 260. 
Method: I went through each test file and searched whether the testing is done on the actual behaviour or just that the code runs without throwing.

Tests for the token model (emit.test.ts, brand.test.ts, levers.test.ts, dtcg.test.ts) are strict – they test against certain values and will definitely break when the model breaks. The schema.test.ts, figmaMap.test.ts, and codegen tests are also specific enough to fail on real breakage. That's roughly 70 tests.

The render tests in registry.test.tsx (52 tests) only checks that components render without throwing — they don't assert CSS variables or visual output. They'd catch a crash but not a visual regression like Bug #1 or #2.

CSS contract tests were designed to detect token/CSS mismatch but had the molecules.css flaw. They're real guards for the files they actually scan.

It is the ~18 tests that I do not wholly believe that keeps the total under 278.

**7b. Which tests would you not trust, and why?**

There are two kinds of test that I would not wholly trust:

1. The CSS Contract Test before I made my changes: This test said it "ensures every CSS variable the component stylesheets consume must exist in the token set" but, molecules.css was not in the cssFiles. Bug #2 existed for this very reason. This test had a false sense of security.

2. The "Every renders X with defaultProps" render tests from registry.test.tsx: This test only ensures that the component does not break. They don't test any rendered content like color or borders. This test would be work even if all CSS variables returned an empty value (such as --ev-card-selected-boder).

**7c. Would the suite have caught each of the four bugs?** 
Bug 1 (gray tint): No. There wasn't a single test that verified the merging order of the token layer nor whether the tinted gray values were not equal to some global value of fixed gray. The test suite passed successfully despite the fact that gray tint functionality was completely broken.

Bug 2 (CSS typo): No. The css-contract test only checked the files listed in cssFiles, and molecules.css was not included into it. Thus, the test was unaware of this file in structural terms.

Bug 3 (codegen): No. Codegen tests checked components using fixtures of one module. However, PricingTable with notes: true required testing with fixtures imported from two different modules.

Bug 4 (theme leak): No. There was no test whatsoever that changed the libraries and checked whether the state was reset. It was simply not tested at all.

**7d. One day to make this suite honest — what do you change first?**
I would make the registration of cssFiles automatic. Currently, each time a developer adds a new CSS file in a library, he/she has to register the new file in the cssFiles array manually; and if not done (as was done with molecules.css), the contract test skips that file silently. I would modify the manifest test or the library declaration to make cssFiles derivation based on actual CSS files import in the package's index.ts using build time glob/static-analysis so that the coverage is automatic.
This single change alone would have caught Bug 2.
