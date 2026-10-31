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
    text: '#26352e',
    tint: '#d95f4b',

    // Core surfaces
    background: '#f6f5ef',
    foreground: '#26352e',

    // Cards / elevated surfaces
    card: '#fffefa',
    cardForeground: '#26352e',

    // Primary action color (buttons, links, active states)
    primary: '#d95f4b',
    primaryForeground: '#fffefa',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#e7eee5',
    secondaryForeground: '#375343',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#eeeee7',
    mutedForeground: '#737c74',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#dce9d7',
    accentForeground: '#365741',

    // Destructive actions (delete, error states)
    destructive: '#cf3636',
    destructiveForeground: '#ffffff',

    // Borders and input outlines
    border: '#e2e5dc',
    input: '#d9ded5',
    protein: '#648a68',
    carbs: '#bb873e',
    fat: '#cf705c',
  },

  dark: {
    text: '#f3f1e9',
    tint: '#f08b76',
    background: '#19211d',
    foreground: '#f3f1e9',
    card: '#232d27',
    cardForeground: '#f3f1e9',
    primary: '#f08b76',
    primaryForeground: '#262a25',
    secondary: '#303d34',
    secondaryForeground: '#e8eee5',
    muted: '#2b352e',
    mutedForeground: '#aab4a9',
    accent: '#3a5140',
    accentForeground: '#e3efdf',
    destructive: '#d94f4f',
    destructiveForeground: '#ffffff',
    border: '#3c493f',
    input: '#465449',
    protein: '#91b88d',
    carbs: '#e0b36b',
    fat: '#f0917d',
  },

  themes: {
    botanical: {
      light: {
        text: '#26352e', tint: '#d95f4b', background: '#f6f5ef', foreground: '#26352e',
        card: '#fffefa', cardForeground: '#26352e', primary: '#d95f4b', primaryForeground: '#fffefa',
        secondary: '#e7eee5', secondaryForeground: '#375343', muted: '#eeeee7', mutedForeground: '#737c74',
        accent: '#dce9d7', accentForeground: '#365741', destructive: '#cf3636',
        destructiveForeground: '#ffffff', border: '#e2e5dc', input: '#d9ded5',
        protein: '#648a68', carbs: '#bb873e', fat: '#cf705c',
      },
      dark: {
        text: '#f3f1e9', tint: '#f08b76', background: '#19211d', foreground: '#f3f1e9',
        card: '#232d27', cardForeground: '#f3f1e9', primary: '#f08b76', primaryForeground: '#262a25',
        secondary: '#303d34', secondaryForeground: '#e8eee5', muted: '#2b352e', mutedForeground: '#aab4a9',
        accent: '#3a5140', accentForeground: '#e3efdf', destructive: '#d94f4f',
        destructiveForeground: '#ffffff', border: '#3c493f', input: '#465449',
        protein: '#91b88d', carbs: '#e0b36b', fat: '#f0917d',
      },
    },
    navy: {
      light: {
        text: '#18324b', tint: '#11a8c5', background: '#edf4f8', foreground: '#18324b',
        card: '#fbfdff', cardForeground: '#18324b', primary: '#087f9b', primaryForeground: '#f7fdff',
        secondary: '#dcecf3', secondaryForeground: '#16475d', muted: '#e5eef2', mutedForeground: '#5e7482',
        accent: '#cdeaf1', accentForeground: '#15546b', destructive: '#c34c53',
        destructiveForeground: '#ffffff', border: '#d3e2e9', input: '#c8dce5',
        protein: '#398c86', carbs: '#c18b42', fat: '#cc6c70',
      },
      dark: {
        text: '#eaf5fb', tint: '#49c7df', background: '#10283c', foreground: '#eaf5fb',
        card: '#17364c', cardForeground: '#eaf5fb', primary: '#4bc4dc', primaryForeground: '#0d2a3d',
        secondary: '#1d4359', secondaryForeground: '#d9f1f7', muted: '#1b3a50', mutedForeground: '#a7c0cc',
        accent: '#20546a', accentForeground: '#ddf7fb', destructive: '#e16b70',
        destructiveForeground: '#ffffff', border: '#315369', input: '#3a5c70',
        protein: '#71c7b3', carbs: '#e2b874', fat: '#f08c91',
      },
    },
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 20,
};

export default colors;
