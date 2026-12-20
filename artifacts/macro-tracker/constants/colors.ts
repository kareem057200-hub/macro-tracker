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
    lilac: {
      light: {
        text: '#302744', tint: '#8b6bd1', background: '#f6f3fb', foreground: '#302744',
        card: '#fdfbff', cardForeground: '#302744', primary: '#6d4bc3', primaryForeground: '#ffffff',
        secondary: '#ebe4f7', secondaryForeground: '#4d3c6c', muted: '#eeeaf4', mutedForeground: '#756c81',
        accent: '#e8def8', accentForeground: '#513c80', destructive: '#bb4f61',
        destructiveForeground: '#ffffff', border: '#ded6ea', input: '#cec5df',
        protein: '#6b8fbe', carbs: '#c18a43', fat: '#c36a88',
      },
      dark: {
        text: '#f4eefb', tint: '#c0a5fa', background: '#171320', foreground: '#f4eefb',
        card: '#211b2d', cardForeground: '#f4eefb', primary: '#c0a5fa', primaryForeground: '#271a40',
        secondary: '#30263f', secondaryForeground: '#f0e7ff', muted: '#2a2338', mutedForeground: '#b5a9c5',
        accent: '#45345f', accentForeground: '#f0e4ff', destructive: '#ed7d91',
        destructiveForeground: '#25121a', border: '#473b56', input: '#554768',
        protein: '#92b7ed', carbs: '#e2b874', fat: '#f09ab6',
      },
    },
    sunset: {
      light: {
        text: '#422e2b', tint: '#e47751', background: '#fff7f1', foreground: '#422e2b',
        card: '#fffdfa', cardForeground: '#422e2b', primary: '#cf5b38', primaryForeground: '#ffffff',
        secondary: '#f5e4d8', secondaryForeground: '#73422f', muted: '#f3ede6', mutedForeground: '#856e65',
        accent: '#ffe1cf', accentForeground: '#8c3e29', destructive: '#bd3e43',
        destructiveForeground: '#ffffff', border: '#ead8ca', input: '#dfc4b4',
        protein: '#398b8f', carbs: '#d3993c', fat: '#d96455',
      },
      dark: {
        text: '#fff0e8', tint: '#ffad83', background: '#251814', foreground: '#fff0e8',
        card: '#35221c', cardForeground: '#fff0e8', primary: '#ff9b74', primaryForeground: '#421f15',
        secondary: '#4a2e24', secondaryForeground: '#fff0e8', muted: '#3d2a22', mutedForeground: '#d4b6a9',
        accent: '#643627', accentForeground: '#ffe4d4', destructive: '#ff8585',
        destructiveForeground: '#3b1313', border: '#604136', input: '#765243',
        protein: '#79d2ce', carbs: '#ecc378', fat: '#ff9b90',
      },
    },
    forest: {
      light: {
        text: '#24382d', tint: '#4e9b68', background: '#f2f7f1', foreground: '#24382d',
        card: '#fbfef9', cardForeground: '#24382d', primary: '#35734c', primaryForeground: '#ffffff',
        secondary: '#e3efe4', secondaryForeground: '#34523b', muted: '#eaf1ea', mutedForeground: '#69806d',
        accent: '#dceee0', accentForeground: '#2f603f', destructive: '#c14348',
        destructiveForeground: '#ffffff', border: '#d2e2d4', input: '#c3d8c7',
        protein: '#49867d', carbs: '#b88642', fat: '#c96d68',
      },
      dark: {
        text: '#e8f4eb', tint: '#81ce98', background: '#13221a', foreground: '#e8f4eb',
        card: '#1d3025', cardForeground: '#e8f4eb', primary: '#81ce98', primaryForeground: '#173323',
        secondary: '#294335', secondaryForeground: '#e7f5e9', muted: '#26382d', mutedForeground: '#afc2b2',
        accent: '#31563c', accentForeground: '#e3f8e8', destructive: '#f17c7c',
        destructiveForeground: '#351313', border: '#3c5a45', input: '#4c6a54',
        protein: '#79c8b8', carbs: '#e4bf7d', fat: '#f09b8d',
      },
    },
    graphite: {
      light: {
        text: '#28323d', tint: '#647f9a', background: '#f2f4f7', foreground: '#28323d',
        card: '#ffffff', cardForeground: '#28323d', primary: '#4b6077', primaryForeground: '#ffffff',
        secondary: '#e4e9ef', secondaryForeground: '#3d4e62', muted: '#e9edf1', mutedForeground: '#687482',
        accent: '#dde5ee', accentForeground: '#3d5268', destructive: '#bd4b55',
        destructiveForeground: '#ffffff', border: '#d6dde5', input: '#c5cfd9',
        protein: '#4f8985', carbs: '#b18449', fat: '#bd6f75',
      },
      dark: {
        text: '#edf1f5', tint: '#a4bdd5', background: '#171d24', foreground: '#edf1f5',
        card: '#222b35', cardForeground: '#edf1f5', primary: '#a4bdd5', primaryForeground: '#1a2835',
        secondary: '#303c49', secondaryForeground: '#e8eef3', muted: '#2b3540', mutedForeground: '#aeb9c4',
        accent: '#3a4c5e', accentForeground: '#e9f1fa', destructive: '#f08084',
        destructiveForeground: '#321416', border: '#40505e', input: '#526372',
        protein: '#7cc3b7', carbs: '#e0bc7d', fat: '#ed999e',
      },
    },
    charcoalGold: {
      light: {
        text: '#342d21', tint: '#a77b2e', background: '#f5f1e8', foreground: '#342d21',
        card: '#fffdf8', cardForeground: '#342d21', primary: '#9a7028', primaryForeground: '#fffaf0',
        secondary: '#ece4d3', secondaryForeground: '#5c4725', muted: '#eee9df', mutedForeground: '#817762',
        accent: '#f1e2bd', accentForeground: '#684b18', destructive: '#b44f4b',
        destructiveForeground: '#ffffff', border: '#ded5c2', input: '#d3c7ae',
        protein: '#66816b', carbs: '#b08337', fat: '#b96f61',
      },
      dark: {
        text: '#f4eddf', tint: '#dfb75c', background: '#171614', foreground: '#f4eddf',
        card: '#211f1b', cardForeground: '#f4eddf', primary: '#dfb75c', primaryForeground: '#2c2311',
        secondary: '#302b21', secondaryForeground: '#f0dfb5', muted: '#292722', mutedForeground: '#b2a68e',
        accent: '#45391f', accentForeground: '#f3d99b', destructive: '#e47b71',
        destructiveForeground: '#321513', border: '#494132', input: '#5b503b',
        protein: '#92b58d', carbs: '#e1b75b', fat: '#e18b7d',
      },
    },
    citrusPulse: {
      light: {
        text: '#263322', tint: '#5f8b24', background: '#f5f8e9', foreground: '#263322',
        card: '#fffef9', cardForeground: '#263322', primary: '#557d20', primaryForeground: '#ffffff',
        secondary: '#e5efd5', secondaryForeground: '#334b25', muted: '#ebefe2', mutedForeground: '#5f6b54',
        accent: '#dff29b', accentForeground: '#35491d', destructive: '#bd4545',
        destructiveForeground: '#ffffff', border: '#d8e2c8', input: '#c6d4b0',
        protein: '#3d7859', carbs: '#a86a17', fat: '#c6534a',
      },
      dark: {
        text: '#f2f6e9', tint: '#c5ed68', background: '#151b14', foreground: '#f2f6e9',
        card: '#20291d', cardForeground: '#f2f6e9', primary: '#c5ed68', primaryForeground: '#263515',
        secondary: '#2d3b25', secondaryForeground: '#eaf3d7', muted: '#252f20', mutedForeground: '#b2bea3',
        accent: '#3b4d27', accentForeground: '#e6f5c4', destructive: '#ff8d84',
        destructiveForeground: '#351313', border: '#3d4c31', input: '#4b5e3b',
        protein: '#9bd7a4', carbs: '#f3bd65', fat: '#ff9a8d',
      },
    },
    obsidian: {
      light: {
        text: '#24272b', tint: '#4b535e', background: '#f1f2f3', foreground: '#24272b',
        card: '#fcfcfd', cardForeground: '#24272b', primary: '#343a42', primaryForeground: '#ffffff',
        secondary: '#e3e6e9', secondaryForeground: '#343a42', muted: '#e9ebed', mutedForeground: '#5c636b',
        accent: '#dfe4e8', accentForeground: '#343a42', destructive: '#b83c43',
        destructiveForeground: '#ffffff', border: '#d2d6da', input: '#c2c8ce',
        protein: '#356d55', carbs: '#8b5a16', fat: '#a94442',
      },
      dark: {
        text: '#f1f3f5', tint: '#d3d9df', background: '#050607', foreground: '#f1f3f5',
        card: '#111315', cardForeground: '#f1f3f5', primary: '#d5dbe1', primaryForeground: '#14171a',
        secondary: '#202428', secondaryForeground: '#e8ebee', muted: '#1b1e21', mutedForeground: '#b1b8bf',
        accent: '#292e33', accentForeground: '#edf0f2', destructive: '#ff8b91',
        destructiveForeground: '#351215', border: '#353a40', input: '#454c53',
        protein: '#88c9a4', carbs: '#edbd6c', fat: '#f08e91',
      },
    },
    rosewood: {
      light: {
        text: '#39252e', tint: '#a84c6d', background: '#fbf2f5', foreground: '#39252e',
        card: '#fffafd', cardForeground: '#39252e', primary: '#963c5d', primaryForeground: '#ffffff',
        secondary: '#f0dfe6', secondaryForeground: '#603247', muted: '#f1e8ec', mutedForeground: '#705b64',
        accent: '#f2dce5', accentForeground: '#71354d', destructive: '#aa303c',
        destructiveForeground: '#ffffff', border: '#e4d1d9', input: '#d7bdc8',
        protein: '#39725d', carbs: '#875315', fat: '#a34055',
      },
      dark: {
        text: '#f7edf1', tint: '#ef9ab6', background: '#201218', foreground: '#f7edf1',
        card: '#2c1922', cardForeground: '#f7edf1', primary: '#ed9ab5', primaryForeground: '#351a27',
        secondary: '#3e2431', secondaryForeground: '#f6e8ee', muted: '#34212a', mutedForeground: '#d1b8c2',
        accent: '#4a2a39', accentForeground: '#f9eaf0', destructive: '#ff8b91',
        destructiveForeground: '#351215', border: '#563746', input: '#694354',
        protein: '#8ed0ad', carbs: '#edbd6c', fat: '#f08eaa',
      },
    },
    emeraldCalm: {
      light: {
        text: '#19362b', tint: '#2d7a57', background: '#f2f7f3', foreground: '#19362b',
        card: '#ffffff', cardForeground: '#19362b', primary: '#286b4c', primaryForeground: '#ffffff',
        secondary: '#e2efe6', secondaryForeground: '#284b35', muted: '#eaf1ec', mutedForeground: '#52665a',
        accent: '#d8ebdd', accentForeground: '#225339', destructive: '#b33a42',
        destructiveForeground: '#ffffff', border: '#d1e0d5', input: '#b8d1c0',
        protein: '#33745b', carbs: '#94631e', fat: '#a6524d',
      },
      dark: {
        text: '#eaf5ed', tint: '#8bd3a7', background: '#101c16', foreground: '#eaf5ed',
        card: '#1b2a21', cardForeground: '#eaf5ed', primary: '#8bd3a7', primaryForeground: '#123323',
        secondary: '#2a3d31', secondaryForeground: '#eaf5ed', muted: '#26372d', mutedForeground: '#bdcbbf',
        accent: '#33513d', accentForeground: '#eaf7ec', destructive: '#f08080',
        destructiveForeground: '#321314', border: '#435749', input: '#5b7461',
        protein: '#80d0b1', carbs: '#f1c57a', fat: '#f49a91',
      },
    },
    midnightOcean: {
      light: {
        text: '#1b3147', tint: '#087a9e', background: '#eef4f8', foreground: '#1b3147',
        card: '#ffffff', cardForeground: '#1b3147', primary: '#075b7c', primaryForeground: '#ffffff',
        secondary: '#dceaf1', secondaryForeground: '#164358', muted: '#e7eef2', mutedForeground: '#526979',
        accent: '#d7ecf5', accentForeground: '#154b66', destructive: '#b83b4a',
        destructiveForeground: '#ffffff', border: '#cfdee7', input: '#bdd1dc',
        protein: '#28756c', carbs: '#8c5f1b', fat: '#a64f5c',
      },
      dark: {
        text: '#ebf4fa', tint: '#78c8e7', background: '#0b1b2b', foreground: '#ebf4fa',
        card: '#142a3e', cardForeground: '#ebf4fa', primary: '#78c8e7', primaryForeground: '#0a2436',
        secondary: '#1d3a50', secondaryForeground: '#e5f2f9', muted: '#1a3348', mutedForeground: '#bdd0dd',
        accent: '#244c65', accentForeground: '#e7f6fc', destructive: '#ff8a91',
        destructiveForeground: '#351316', border: '#375164', input: '#4b687d',
        protein: '#79d3c3', carbs: '#e8be76', fat: '#f39aa0',
      },
    },
    desertSand: {
      light: {
        text: '#352a1d', tint: '#986326', background: '#faf5eb', foreground: '#352a1d',
        card: '#fffefb', cardForeground: '#352a1d', primary: '#80551c', primaryForeground: '#ffffff',
        secondary: '#efe3cf', secondaryForeground: '#59401e', muted: '#f2ebdd', mutedForeground: '#625642',
        accent: '#f1e1c3', accentForeground: '#634515', destructive: '#b63f43',
        destructiveForeground: '#ffffff', border: '#e1d3b9', input: '#d0be9c',
        protein: '#4e7560', carbs: '#986019', fat: '#a44f44',
      },
      dark: {
        text: '#f6eddc', tint: '#e0b86e', background: '#211a12', foreground: '#f6eddc',
        card: '#2f251a', cardForeground: '#f6eddc', primary: '#e0b86e', primaryForeground: '#31220c',
        secondary: '#433423', secondaryForeground: '#f8ecd5', muted: '#382d20', mutedForeground: '#cdbda3',
        accent: '#594522', accentForeground: '#fff0cd', destructive: '#f28a82',
        destructiveForeground: '#3a1713', border: '#5c4a32', input: '#705c3f',
        protein: '#9ccbaa', carbs: '#eac77d', fat: '#eda091',
      },
    },
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 20,
};

export const accentSwatches = {
  theme: null,
  cyan: {
    light: { primary: '#0e7490', primaryForeground: '#ffffff', tint: '#0891b2', accent: '#ddf6fa', accentForeground: '#155e75' },
    dark: { primary: '#58d5e8', primaryForeground: '#082733', tint: '#67e8f9', accent: '#12495b', accentForeground: '#daf8fd' },
  },
  violet: {
    light: { primary: '#6d28d9', primaryForeground: '#ffffff', tint: '#8b5cf6', accent: '#eee7ff', accentForeground: '#5b21b6' },
    dark: { primary: '#c4b5fd', primaryForeground: '#251a4a', tint: '#a78bfa', accent: '#41316c', accentForeground: '#f1eafe' },
  },
  coral: {
    light: { primary: '#c2414c', primaryForeground: '#ffffff', tint: '#e05865', accent: '#fce7e7', accentForeground: '#9f1239' },
    dark: { primary: '#fca5a5', primaryForeground: '#451a1a', tint: '#fb7185', accent: '#552c37', accentForeground: '#ffe4e6' },
  },
  mint: {
    light: { primary: '#047857', primaryForeground: '#ffffff', tint: '#10b981', accent: '#ddf7ec', accentForeground: '#065f46' },
    dark: { primary: '#6ee7b7', primaryForeground: '#07382d', tint: '#34d399', accent: '#15483a', accentForeground: '#dcfce7' },
  },
  amber: {
    light: { primary: '#a16207', primaryForeground: '#ffffff', tint: '#d97706', accent: '#fff3d6', accentForeground: '#854d0e' },
    dark: { primary: '#fcd34d', primaryForeground: '#362508', tint: '#fbbf24', accent: '#4a381a', accentForeground: '#fef3c7' },
  },
} as const;

export default colors;
