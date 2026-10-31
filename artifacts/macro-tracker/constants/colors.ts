/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    // Legacy aliases (kept for backward compatibility)
    text: '#20231e',
    tint: '#e15d45',

    // Core surfaces
    background: '#f8f7f2',
    foreground: '#20231e',

    // Cards / elevated surfaces
    card: '#fffdf9',
    cardForeground: '#20231e',

    // Primary action color (buttons, links, active states)
    primary: '#e15d45',
    primaryForeground: '#ffffff',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#edf0e5',
    secondaryForeground: '#344637',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#eeeee8',
    mutedForeground: '#64675d',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#dce8d2',
    accentForeground: '#304b35',

    // Destructive actions (delete, error states)
    destructive: '#c7473e',
    destructiveForeground: '#ffffff',

    // Borders and input outlines
    border: '#e3e1d7',
    input: '#dcdacf',
    protein: '#678d55',
    carbs: '#d89a45',
    fat: '#d56d59',
  },

  dark: {
    text: '#f3f0e8',
    tint: '#f08068',
    background: '#171a17',
    foreground: '#f3f0e8',
    card: '#222722',
    cardForeground: '#f3f0e8',
    primary: '#f08068',
    primaryForeground: '#241d1a',
    secondary: '#2c362d',
    secondaryForeground: '#dfe8d8',
    muted: '#292d29',
    mutedForeground: '#b1b4a8',
    accent: '#304333',
    accentForeground: '#dce8d2',
    destructive: '#e05d52',
    destructiveForeground: '#ffffff',
    border: '#383d37',
    input: '#383d37',
    protein: '#8dbb78',
    carbs: '#e3b15f',
    fat: '#ee8971',
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 18,
};

export default colors;
