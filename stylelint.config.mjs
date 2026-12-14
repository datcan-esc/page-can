// Allow token-based radius adjustments while rejecting standalone px values.
const radiusAdjustment = String.raw`calc\(var\(--radius-[a-z-]+\)\s*[+-]\s*\d+(?:\.\d+)?px\)`;
const rawRadius = new RegExp(String.raw`^(?:${radiusAdjustment}|(?!${radiusAdjustment}).)*?\d+(?:\.\d+)?px`, 'i');

export default {
  ignoreFiles: ['**/node_modules/**', '**/.output/**', '**/.wxt/**'],
  rules: {
    'color-no-hex': true,
    'color-named': 'never',
    'declaration-property-value-disallowed-list': [
      {
        'font-size': [/^\d*\.?\d+(px|rem|em)$/i],
        'border-radius': [rawRadius],
        'font-weight': [/^\d+$/],
      },
      { message: 'Use design tokens from styles/tokens.css instead of raw font sizes, font weights, or border radii.' },
    ],
  },
  overrides: [
    {
      files: ['styles/tokens.css'],
      rules: {
        'color-no-hex': null,
        'color-named': null,
        'declaration-property-value-disallowed-list': null,
      },
    },
  ],
};
