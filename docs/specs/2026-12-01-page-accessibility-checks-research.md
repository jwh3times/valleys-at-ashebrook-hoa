# Page-level accessibility checks: what can check rendered pages in day and dusk

Date: 2026-12-01  
Issue: [#699 — Page-level accessibility checks: what can check rendered pages in day and dusk here?](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/699)  
Feeds: [#700](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/700), which makes the decision. This file only records facts.

This is research, not a design proposal. Every web source was read on 2026-12-01. A statement
marked **Observed** comes from a probe run on this machine for this ticket (versions are under
[Probes](#probes)). A statement marked **Inference** is this document's own reasoning, not
something a source says.

The quality bar being checked against is the one on the redesign map
([#660](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/660)): WCAG 2.2 AA in day
and dusk, `prefers-reduced-motion` respected, real content without JavaScript, and touch targets
of at least 44 px. Dusk is set by the `__Host-color-scheme` cookie, which makes the server render
`data-color-scheme` on `<html>`. With no cookie, the site follows `prefers-color-scheme`
([#664](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/664)).

## Bottom line

- **axe-core under jsdom checks markup only.** Name, role, ARIA, `alt`, labels, `lang`, title
  and heading order give real verdicts. `color-contrast` comes back **incomplete** with an error.
  **`target-size` passes everything**, which is a false pass, not an incomplete. Two page-level
  rules (`landmark-one-main`, `page-has-heading-one`) also error out. Layout-dependent rules
  (`link-in-text-block`, `scrollable-region-focusable`) report inapplicable. axe's own README says
  it has "limited support for JSDOM" and that `color-contrast` "is known not to work with JSDOM".
- **Contrast in dusk and target size need a real browser.** In headless Chromium (local Edge),
  `@axe-core/playwright` caught a dusk-only contrast failure both ways: through emulated
  `colorScheme: 'dark'` and through the `__Host-color-scheme=dark` cookie. It also failed 16 px
  buttons on `target-size` (**Observed**).
- **axe cannot run with JavaScript turned off.** With `javaScriptEnabled: false`,
  `AxeBuilder.analyze()` throws "Frame cannot run scripts", in legacy mode too. Injecting axe by
  hand loads it, but `axe.run()` never resolves (**Observed**). So "works without JavaScript" is
  checked with plain Playwright assertions on a JS-off page, and the axe scans run with JS on.
- **44 px is checkable, but not with axe's defaults.** The `target-size` rule is SC 2.5.8 (24 px)
  and passes a target that is either 24 px or has 24 px of spacing. Its thresholds are check
  options (`minSize`, `minOffset`), and `axe.configure` can override them and the rule's `any`
  list. Set to 44 px with the spacing check removed, it failed a 30 px button and a short skip
  link (**Observed**). Even so, it is still axe's own matching and measuring, not an
  implementation of SC 2.5.5's exceptions.
- **Most of WCAG 2.2 AA has no axe rule.** Going by the rule tags, 21 of the 55 A and AA success
  criteria have at least one axe rule, and 34 have none. Those 34 include non-text contrast
  (1.4.11), focus visible (2.4.7), focus not obscured (2.4.11), reflow (1.4.10) and keyboard
  traps (2.1.2), which matter most for a new theme. `prefers-reduced-motion` is not an AA
  criterion and no axe rule touches it.

## 1. axe-core under jsdom, on Container-rendered HTML

### What the sources say

- axe-core's README: "There is limited support for JSDOM. We will attempt to make all rules
  compatible with JSDOM but where this is not possible, we recommend turning those rules off.
  Currently the `color-contrast` rule is known not to work with JSDOM."
  <https://github.com/dequelabs/axe-core#supported-browsers>
- The jsdom README puts layout "outside the scope of jsdom": "the ability to calculate where
  elements will be visually laid out as a result of CSS". It returns "zeros for many layout-related
  properties", and with `pretendToBeVisual` it "does not do any layout or rendering". Canvas comes
  from `@napi-rs/canvas`, already a devDependency here. <https://github.com/jsdom/jsdom>
- axe's results model: `incomplete` ("needs review") results "were aborted and require further
  testing. This can happen either because of technical restrictions to what the rule can test, or
  because a JavaScript error occurred."
  <https://github.com/dequelabs/axe-core/blob/develop/doc/API.md#results-object>
- The `target-size` rule is `enabled: false` by default and tagged `wcag22aa`/`wcag258`. Its
  `any` list is `["target-size", "target-offset"]`, so a target passes if either check passes.
  <https://github.com/dequelabs/axe-core/blob/develop/lib/rules/target-size.json>.
  The rule-descriptions page says the WCAG 2.2 rules are "disabled by default, until WCAG 2.2 is
  more widely adopted and required".
  <https://github.com/dequelabs/axe-core/blob/develop/doc/rule-descriptions.md>

### What the probe saw (axe-core 4.14.1, jsdom 31.0.1, with and without `@napi-rs/canvas`)

The probe used a static page with known defects: a missing `alt`, an empty button, an unlabelled
input, a skipped heading level, low-contrast text, two 16 px buttons side by side, a link styled
like body text, and a short scrolling box. It ran with the WCAG A/AA, 2.1, 2.2 and best-practice
tags, plus `target-size` turned on. **Observed:**

| Result                                    | Rules                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Real violations found                     | `button-name`, `image-alt`, `label`, `heading-order`                                                                                                                                                                                                                                                                |
| Real passes (markup checks)               | `document-title`, `html-has-lang`, `html-lang-valid`, `link-name`, `bypass`, `region`, `landmark-*` (top-level, no duplicates, unique), `meta-viewport`, `nested-interactive`, `form-field-multiple-labels`, `avoid-inline-spacing`, `aria-hidden-body`, `empty-heading`, `label-title-only`, `image-redundant-alt` |
| **Incomplete, error**                     | `color-contrast` (without canvas: "Cannot read properties of null (reading 'canvas')"; with `@napi-rs/canvas`: "getClientRects is not a function"), `landmark-one-main` and `page-has-heading-one` ("document.elementFromPoint is not a function")                                                                  |
| **False pass**                            | `target-size`: both 16 px buttons pass with `closestOffset: 24`, because every rect is 0×0                                                                                                                                                                                                                          |
| Inapplicable although the defect is there | `link-in-text-block` (a link styled like body text), `scrollable-region-focusable` (an overflowing box)                                                                                                                                                                                                             |

Other observed facts that matter for dusk under jsdom:

- jsdom's `getComputedStyle` resolved `light-dark()` tokens by the forced scheme. With
  `:root[data-color-scheme="dark"] { color-scheme: dark }`, a `light-dark(#111111, #eeeeee)`
  colour computed as `rgb(238, 238, 238)`, and as `rgb(17, 17, 17)` for light or no attribute.
  So the **colours** of a forced dusk page can be read in jsdom. axe's contrast rule still cannot
  use them, because it needs element geometry.
- jsdom has no `window.matchMedia`, so the "follow device" path (`prefers-color-scheme`) cannot be
  emulated there.

### Where the HTML would come from in this repository

- The page tests that use the Astro Container API (`test/server/meeting-pages.test.ts` and ten
  others) run under `vitest.workers.config.ts` inside workerd, because the pages import
  `cloudflare:workers` and read D1. The jsdom suite (`vitest.config.ts`, `environment: 'jsdom'`)
  excludes `test/server/**` and strips the Cloudflare plugins.
- **Inference, not verified:** running axe on Container output needs a DOM. Either jsdom (or
  another DOM) has to load inside the workerd pool, or the rendered HTML string has to cross into
  a Node-side jsdom. Neither has been tried here. jsdom relies on Node built-ins, so whether it
  loads under workerd with `nodejs_compat` is an open question for a spike.
- **Inference:** Container output is the page's HTML. Whether it includes the bundled stylesheet
  depends on how Astro emits styles in that mode, and this was not checked. That does not affect
  the markup rules, which do not need CSS. It would matter only to the colour reading above.

## 2. A real browser: Playwright with `@axe-core/playwright`

### Driving the four conditions

| Condition                  | Playwright mechanism                                                                                                                                               | Source                                                                                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dusk, following the device | `colorScheme: 'dark'` context option, or `page.emulateMedia({ colorScheme: 'dark' })`. "Emulates prefers-colors-scheme media feature."                             | <https://playwright.dev/docs/api/class-browser#browser-new-context>, <https://playwright.dev/docs/emulation>                                                                      |
| Dusk, chosen (cookie)      | `context.addCookies([...])` ("Either `url` or both `domain` and `path` are required"), or a `cookie` header through `extraHTTPHeaders` ("sent with every request") | <https://playwright.dev/docs/api/class-browsercontext#browser-context-add-cookies>, <https://playwright.dev/docs/api/class-browsercontext#browser-context-set-extra-http-headers> |
| Reduced motion             | `reducedMotion: 'reduce'`. "Emulates 'prefers-reduced-motion' media feature."                                                                                      | <https://playwright.dev/docs/api/class-browser#browser-new-context>                                                                                                               |
| JavaScript off             | `javaScriptEnabled: false` (`test.use({ javaScriptEnabled: false })`)                                                                                              | <https://playwright.dev/docs/emulation#javascript-enabled>                                                                                                                        |
| Also available             | `forcedColors: 'active'`, `contrast: 'more'`, `viewport`, `hasTouch`, `isMobile`, device descriptors                                                               | <https://playwright.dev/docs/api/class-browser#browser-new-context>                                                                                                               |

**Observed**, in headless Edge 158 through playwright-core 1.65.1 and `@axe-core/playwright` 4.14.1,
against a small Node server that renders `data-color-scheme` from the cookie the way #664
describes:

- **The cookie route.** `addCookies` with `url: 'http://localhost:<port>/'` was rejected with
  "Invalid cookie fields", whether or not `secure` was set. Setting `domain: 'localhost'`,
  `path: '/'` and `secure: true` instead was accepted, the browser sent the cookie over plain
  `http://localhost`, and the server rendered `data-color-scheme="dark"`. A raw `cookie` header
  in `extraHTTPHeaders` also worked. That route skips the browser's cookie jar entirely, so it does not exercise the
  `__Host-` rules. MDN: a `__Host-` cookie needs `Secure`, `Path=/` and no `Domain`. The `https:`
  requirement of `Secure` "is ignored when the `Secure` attribute is set by localhost".
  <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie>
- **Dusk contrast.** A muted token that is fine in day and too dark in dusk passed
  `color-contrast` under default emulation. It **failed** under both `colorScheme: 'dark'` and the
  cookie. So the two dusk routes (following the device, and chosen) are separate runs of the same
  scan.
- **Reduced motion.** With `reducedMotion: 'reduce'`, `getComputedStyle(el).animationName` went
  from `spin` to `none` for a rule inside `@media (prefers-reduced-motion: reduce)`. axe has no
  rule for this, so checking it means asserting on computed styles or on
  `document.getAnimations()`. That is **Inference** about which assertion to write.
- **JavaScript off.** The page's inline script did not run, and `locator.textContent()` still
  read the server-rendered text. `AxeBuilder.analyze()` threw
  `page.evaluate: Error: Frame cannot run scripts`, with and without `setLegacyMode()`. Injecting
  `axe.min.js` with `addScriptTag` loaded `window.axe`, but `axe.run()` did not resolve within 15 s.
- **Real incompletes still happen.** In the browser, `color-contrast` returned two 16 px icon
  buttons as `incomplete`. So a gate on `violations` alone leaves review items behind, and that
  is a decision for #700.
- **Speed.** Each context, navigation and two-rule scan took about 0.3 to 0.6 s on this machine.
  That is not a CI measurement.

### `@axe-core/playwright` API facts

- Install `playwright` (or `@playwright/test`) and `@axe-core/playwright`. Its version tracks
  axe-core's major and minor ("if the API version is v4.7.2 … axe-core … will be v4.7.x"), not
  SemVer. <https://github.com/dequelabs/axe-core-npm/blob/develop/packages/playwright/README.md>
- Chainable `withTags`, `withRules`, `disableRules`, `include`, `exclude`, `options` and
  `setLegacyMode`. The constructor also takes `axeSource`, which is how a custom configuration
  such as the 44 px one below can be prepended (**Observed** in the type definitions and the probe).
  Same README.
- Playwright's guide uses `withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])`. WCAG 2.2's
  rule needs `wcag22aa` added. The guide recommends fixtures for shared configuration. It also
  says "Do not use a snapshot of the entire accessibilityScanResults.violations array" and to
  fingerprint known issues instead. It warns: "many accessibility problems can only be discovered
  through manual testing". <https://playwright.dev/docs/accessibility-testing>

### Which server to point it at

- With Astro 6 and later, "`astro dev` and `astro preview` now use the Cloudflare Vite plugin to
  run your site using the real Workers runtime (`workerd`)". The preview "closely mirroring
  production behavior" requires a prior `astro build`. Local secrets come from `.dev.vars`. The
  page does not say where local D1 data lives.
  <https://docs.astro.build/en/guides/integrations-guide/cloudflare/>
- Here, `npm run dev` serves on port 4321, and `SETUP.md` documents a
  `wrangler dev -c dist/server/wrangler.json … --port 8788` path for the built Worker. Local D1 needs
  `npm run db:migrate:local`.
- Playwright's `webServer` starts the server and waits for `url` to answer "a 2xx, 3xx, 400, 401,
  402, or 403 status code". It has `reuseExistingServer` (commonly `!process.env.CI`), a
  `timeout` defaulting to 60 000 ms, and `env`. <https://playwright.dev/docs/test-webserver>
- **Inference:** unlike the Container tests, which seed D1 inside each test, a browser run reads
  whatever is in the server's local D1. A CI job would have to migrate and seed it, and supply
  placeholder secrets (CI has no `.dev.vars` or `.env`, per AGENTS.md). Homeowner and board pages
  would also need a signed-in session. All of that is setup work the current CI does not do.

### CI cost

- Today, `.github/workflows/build.yml` is one `ubuntu-latest` job that runs formatting, lint, the
  agent and doc checks, `npm run check`, `npm test`, `npm run test:server`, `npm run build` and
  `npm run deploy:check`. Its last five runs on `main` took about 4 to 6 minutes from start to
  finish (`gh run list --workflow build.yml --branch main`).
- Playwright's CI example adds `npx playwright install --with-deps` and `npx playwright test`,
  then uploads `playwright-report/`. It recommends `workers: 1` on CI "to prioritize stability and
  reproducibility". "Caching browser binaries is not recommended", because restoring takes about
  as long as downloading, and OS dependencies can't be cached. It offers the
  `mcr.microsoft.com/playwright` Docker image as an alternative. <https://playwright.dev/docs/ci>
- One browser can be installed with `npx playwright install --with-deps chromium`. Headless runs
  without a `channel` use `chromium-headless-shell`, and `--only-shell` skips the full Chromium
  download. Playwright gives about 281 MB on disk for Chromium. <https://playwright.dev/docs/browsers>
- **Not measured:** the added minutes per CI run. It would be the browser install, a build or dev
  server start, D1 migration and seeding, and the scans. Measuring it needs a spike branch.

## 3. Touch targets: 24 px (AA) and 44 px (the map's bar)

- **SC 2.5.8 Target Size (Minimum), AA:** "at least 24 by 24 CSS pixels". It has a spacing
  exception: a "24 CSS pixel diameter circle is centered on the bounding box of each" undersized
  target, and the circles must "not intersect another target or the circle for another undersized
  target". There is also an inline exception ("in a sentence or its size is otherwise constrained
  by the line-height of non-target text").
  <https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html>
- **SC 2.5.5 Target Size (Enhanced), AAA:** "at least 44 by 44 CSS pixels". The exceptions are
  Equivalent, Inline, User Agent Control and Essential. There is **no spacing exception**.
  Overlapping areas "should not be included in the measurement". Sufficient technique C44, no test
  procedure. <https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html>
- **axe's implementation.** The `target-size` check has `options: { "minSize": 24 }` and
  `target-offset` has `options: { "minOffset": 24 }`. The rule passes if either check passes
  (`any`), and only matches widgets that are not inline (`widget-not-inline-matches`).
  <https://github.com/dequelabs/axe-core/blob/develop/lib/checks/mobile/target-size.json>,
  <https://github.com/dequelabs/axe-core/blob/develop/lib/checks/mobile/target-offset.json>,
  <https://github.com/dequelabs/axe-core/blob/develop/lib/rules/target-size.json>.
  `axe.configure` can override an existing check's `options` and an existing rule's
  `any`/`all`/`none`. <https://github.com/dequelabs/axe-core/blob/develop/doc/API.md#api-name-axeconfigure>
- **Observed:** the rule was run with this configuration prepended through `axeSource`:

  ```js
  axe.configure({
    checks: [{ id: 'target-size', options: { minSize: 44 } }],
    rules: [{ id: 'target-size', any: ['target-size'] }],
  });
  ```

  It failed a 30×30 button and a skip link, both of which pass at the default 24 px.

- **What that does not cover (Inference):** this is axe's matching and measuring with a bigger
  number. It is not a check of 2.5.5's exceptions. Equivalent controls and user-agent-sized
  controls would show up as failures to review. Inline links are skipped by axe's matcher, which
  happens to match 2.5.5's Inline exception. It runs only in a real browser, since jsdom reports
  every rect as 0×0. A hand-written Playwright assertion over `locator.boundingBox()` (which
  returned the button's 30×30 box in the probe) is the other route. Either way, someone has to
  decide what counts as a target, so a review item remains for the exceptions.

## 4. What automated checks cannot cover in WCAG 2.2 AA

- W3C: "Tools cannot check all accessibility aspects automatically. Human judgement is required",
  "Sometimes evaluation tools can produce false or misleading results", and tools "can not
  determine accessibility, they can only assist in doing so".
  <https://www.w3.org/WAI/test-evaluate/tools/selecting/>
- axe-core's README: "you can find on average 57% of WCAG issues automatically". axe returns
  `incomplete` items "where axe-core could not be certain, and manual review is needed".
  <https://github.com/dequelabs/axe-core>
- axe "does not test hidden regions, such as inactive menus or modal windows". Tests must open
  them and scan again. That applies to the popover menus and `<details>` planned in
  [#665](https://github.com/jwh3times/valleys-at-ashebrook-hoa/issues/665).
  <https://github.com/dequelabs/axe-core/blob/develop/doc/API.md#api-notes>

**WCAG 2.2 A and AA criteria by axe rule coverage.** This is derived from the `wcag***` tags in
axe-core 4.14's rule list. A tag means some rule touches the criterion, not that the criterion is
fully tested. Experimental rules are excluded, since they are off by default.
<https://github.com/dequelabs/axe-core/blob/develop/doc/rule-descriptions.md>

- **Has at least one axe rule (21):** 1.1.1, 1.2.2 (`video-caption`, needs review only), 1.3.1,
  1.3.5, 1.4.1 (`link-in-text-block`), 1.4.2, 1.4.3, 1.4.4 (`meta-viewport`), 1.4.12, 2.1.1,
  2.2.1, 2.2.2, 2.4.1, 2.4.2, 2.4.4, 2.5.3, 2.5.8, 3.1.1, 3.1.2, 3.3.2, 4.1.2.
- **No axe rule (34):** 1.2.1, 1.2.3, 1.2.4, 1.2.5, 1.3.2 Meaningful Sequence, 1.3.3 Sensory
  Characteristics, 1.3.4 Orientation (experimental `css-orientation-lock` only), 1.4.5 Images of
  Text, **1.4.10 Reflow**, **1.4.11 Non-text Contrast**, 1.4.13 Content on Hover or Focus,
  **2.1.2 No Keyboard Trap**, 2.1.4 Character Key Shortcuts, 2.3.1 Three Flashes, **2.4.3 Focus
  Order**, 2.4.5 Multiple Ways, 2.4.6 Headings and Labels, **2.4.7 Focus Visible**, **2.4.11 Focus
  Not Obscured (Minimum)**, 2.5.1 Pointer Gestures, 2.5.2 Pointer Cancellation, 2.5.4 Motion
  Actuation, 2.5.7 Dragging Movements, 3.2.1 On Focus, 3.2.2 On Input, 3.2.3 Consistent
  Navigation, 3.2.4 Consistent Identification, 3.2.6 Consistent Help, 3.3.1 Error Identification,
  3.3.3 Error Suggestion, 3.3.4 Error Prevention, 3.3.7 Redundant Entry, 3.3.8 Accessible
  Authentication (Minimum), 4.1.3 Status Messages.
- **Dusk-specific gap.** SC 1.4.11 requires 3:1 for "visual information required to identify user
  interface components and states", focus indicators included, and for "parts of graphics required
  to understand the content". axe's `color-contrast` covers text (1.4.3) only, so borders, focus
  rings, icons and chart strokes in dusk are a review item for any axe-based tool.
  <https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html>
- **Reduced motion is not AA.** SC 2.3.3 Animation from Interactions is AAA. `prefers-reduced-motion`
  appears as technique C39. The map's reduced-motion bar is the project's own requirement, and no
  axe rule tests it. <https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html>,
  <https://www.w3.org/WAI/WCAG22/Techniques/css/C39>
- **Inference:** some of the 34 can be partly scripted in Playwright without axe. Reflow can be
  checked by setting a 320 px viewport and comparing `scrollWidth`. Focus order and visibility can
  be checked by tabbing and reading `document.activeElement` or taking screenshots. Obscured focus
  can be checked with `elementFromPoint`. Those would be hand-written tests, not tool coverage, and
  none was tried here.

## Probes

Throwaway scripts run on 2026-12-01 in this session's scratchpad. Nothing was added to the
repository's dependencies. The versions were axe-core 4.14.1, jsdom 31.0.1 (the repository's
version), `@napi-rs/canvas` 1.x, playwright-core 1.65.1 and `@axe-core/playwright` 4.14.1, driving
locally installed Microsoft Edge 158 headless. The browser probe was Chromium-based only: Firefox
and WebKit behaviour (cookie handling on `http://localhost` in particular) was not checked.

## Sources

- axe-core README: <https://github.com/dequelabs/axe-core>
- axe-core API: <https://github.com/dequelabs/axe-core/blob/develop/doc/API.md>
- axe-core rule descriptions (4.14): <https://github.com/dequelabs/axe-core/blob/develop/doc/rule-descriptions.md>
- axe-core `target-size` rule and checks: <https://github.com/dequelabs/axe-core/blob/develop/lib/rules/target-size.json>, <https://github.com/dequelabs/axe-core/blob/develop/lib/checks/mobile/target-size.json>, <https://github.com/dequelabs/axe-core/blob/develop/lib/checks/mobile/target-offset.json>
- `@axe-core/playwright` README: <https://github.com/dequelabs/axe-core-npm/blob/develop/packages/playwright/README.md>
- jsdom README: <https://github.com/jsdom/jsdom>
- Playwright: <https://playwright.dev/docs/accessibility-testing>, <https://playwright.dev/docs/emulation>, <https://playwright.dev/docs/api/class-browser>, <https://playwright.dev/docs/api/class-browsercontext>, <https://playwright.dev/docs/test-webserver>, <https://playwright.dev/docs/ci>, <https://playwright.dev/docs/browsers>
- Astro Cloudflare adapter: <https://docs.astro.build/en/guides/integrations-guide/cloudflare/>
- MDN `Set-Cookie`: <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie>
- W3C WCAG 2.2 Understanding: <https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html>, <https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html>, <https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html>, <https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html>
- W3C WAI, Selecting evaluation tools: <https://www.w3.org/WAI/test-evaluate/tools/selecting/>
