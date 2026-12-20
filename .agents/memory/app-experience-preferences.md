---
name: App experience requirements
description: Owner requirements for languages, first-use help, permissions and update consent.
---

The language switch belongs at the top and must switch the entire app between Arabic and English, including exercise names, explanations and spoken narration.

**Why:** The owner explicitly clarified «لا يقتصر على التمارين فقط بل على التطبيق بشكل كامل».

**How to apply:** Do not describe translating only exercise titles as full language support; keep interface language and spoken guides aligned.

The owner wants a visible app guide and a first-entry explanation for notification and camera permissions.

**Why:** The owner requested an application guide and permission prompts that users can find immediately instead of searching settings.

**How to apply:** Keep permission controls visible at first use, use actual OS permission requests, preserve refusal and defer options, and retain a route to settings. Camera permission must not itself capture or upload anything.

The owner wants compatible cloud updates offered when opening the app, applied only after the user approves.

**Why:** The owner requested avoiding repeated Expo releases for routine changes, with an update notification and an explicit acceptance action.

**How to apply:** Explain native-build limitations honestly; never promise every possible native change can be delivered over the air or restart the app without approval.

The owner wants multiple polished color palettes, a system/light/dark screen mode, and a customizable accent color. Dark charcoal-and-gold is the default for devices without saved appearance choices; preserve existing saved palettes and modes, including navy-and-cyan and botanical-and-coral.

**Why:** The owner previously requested blue as the default, then explicitly changed the app-wide default to charcoal-and-gold.

**How to apply:** Default only devices without saved appearance choices to charcoal-and-gold in dark mode. Keep palette, mode and accent choices per-device, and apply them across the app and native status bar.

The home nutrition summary should let users swipe between macro totals and additional nutrients to reduce vertical space.

**Why:** The owner asked to browse sodium, sugars, fiber, and similar values by swiping rather than stacking every group on the home screen.

**How to apply:** Keep the two nutrient groups in a horizontal pager with a visible page indicator and an accessible way to switch pages.

Users should be able to choose between a compact home dashboard and the detailed layout, independently of palette and light/dark mode.

**Why:** The owner wants both presentation styles available so each user can keep the home screen that suits them.

**How to apply:** Store the layout preference on the device; compact mode removes duplicate calorie details from the nutrient card while keeping calories and remaining amount visible on the main summary.

The owner also wants a last-seven-days macro-distribution donut with grams, energy-share percentages, and daily averages.

**Why:** The owner supplied a reference screen with protein, carbohydrate, and fat shares plus a daily-average panel.

**How to apply:** Calculate shares from estimated macro energy (4 kcal/g for protein and carbs, 9 kcal/g for fat); calculate averages across logged days and state both assumptions clearly.

The owner wants the whole app to feel coherent, calm, welcoming, and easy to use, but not dull. Use lively theme-aware color accents, occasional emojis, and warm encouraging language across the main flows. They also want optional visual identities that differ clearly while staying consistent across every screen; keep the existing identity available. First-use onboarding should feel bright, elegant, and welcoming rather than gloomy. BMI needs an explanation in plain language, including what a value such as 24.5 means for an adult.

**Why:** The owner requested app-wide usability and consistency, shared a bright onboarding reference, asked whether 24.5 is normal or overweight, and explicitly asked for tasteful emojis, motivation, and a separate cohesive visual identity so the app feels less boring.

**How to apply:** Use theme tokens for playful but restrained color, localized encouragement, and a few relevant emojis without clutter or pressure. Apply each optional identity through shared screen, navigation, and component tokens; do not replace the charcoal-and-gold default. Keep a warm, light onboarding treatment. Keep explanations nonjudgmental, show adult BMI ranges with the screening-not-diagnosis caveat, and do not apply adult cutoffs to anyone under 18; their interpretation requires age- and growth-based assessment.

Macro cards should use lightweight food-themed drawings: chicken for protein, grains for carbohydrates, and an oil drop for fat.

**Why:** The owner asked for illustrations rather than photos so each macro category is recognizable without adding heavy media.

**How to apply:** Prefer small theme-aware vector graphics, keep the macro name visible, and avoid photo assets for these indicators.

The owner wants account creation to accept a normal password without demanding an unusually long or highly complex one.

**Why:** The owner asked to make signup passwords easier for users.

**How to apply:** Only adjust the actual Clerk password policy when authorized; do not add local checks that conflict with server-side requirements.

The owner wants AI privacy/provider details centralized on the Privacy Policy screen in Settings, with analysis starting directly from the user's Analyze or Send action instead of an extra consent checkbox.

**Why:** The owner explicitly asked to remove recurring AI consent boxes and long provider explanations from meals, coaching, recipes, and workouts.

**How to apply:** Keep concise AI data-use details on the Settings privacy page. Treat a deliberate Analyze/Send action as session initiation, but preserve necessary operating-system permission prompts and consent for separate actions such as publishing content publicly.
