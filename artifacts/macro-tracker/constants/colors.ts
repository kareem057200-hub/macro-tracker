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
    card: '#ffffff',
    cardForeground: '#20231e',

    // Primary action color (buttons, links, active states)
    primary: '#e15d45',
    primaryForeground: '#ffffff',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#e8eee3',
    secondaryForeground: '#374d33',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#f0eee5',
    mutedForeground: '#797b72',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#e1ebd7',
    accentForeground: '#3c5634',

    // Destructive actions (delete, error states)
    destructive: '#cf3636',
    destructiveForeground: '#ffffff',

    // Borders and input outlines
    border: '#e3e1d7',
    input: '#deddd4',
    protein: '#72965f',
    carbs: '#c58a36',
    fat: '#d66c55',
  },

  dark: {
    text: '#f8f7f2',
    tint: '#ef8f7d',
    background: '#171c19',
    foreground: '#f8f7f2',
    card: '#212623',
    cardForeground: '#f8f7f2',
    primary: '#ef8f7d',
    primaryForeground: '#171c19',
    secondary: '#2f3733',
    secondaryForeground: '#f8f7f2',
    muted: '#2b332f',
    mutedForeground: '#a8aaa0',
    accent: '#3d5237',
    accentForeground: '#e1ebd7',
    destructive: '#d94f4f',
    destructiveForeground: '#ffffff',
    border: '#41453b',
    input: '#41453b',
    protein: '#9abd81',
    carbs: '#e2b56d',
    fat: '#f0917d',
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 18,
};

export default colors;
