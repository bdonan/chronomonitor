import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['scripts/**/*.js', 'tests/**/*.js', '*.config.js'],
    languageOptions: { globals: globals.node },
  },
  {
    // tests hand some functions to the browser
    files: ['tests/**/*.js'],
    languageOptions: { globals: { ...globals.node, document: 'readonly' } },
  },
  {
    rules: {
      'no-unused-vars': 'error',
      'one-var': ['error', 'never'],
      'prefer-const': 'error',
      'prefer-template': 'error',
      'no-shadow': ['error', { builtinGlobals: false }],
      'object-shorthand': 'error',
      'no-extra-boolean-cast': 'error',
      'arrow-body-style': ['error', 'as-needed'],
      'no-var': 'error',
      // "== null" is the one loose comparison allowed: it means "null or undefined"
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-nested-ternary': 'error',
      'no-param-reassign': 'error',
      'prefer-destructuring': ['error', { object: true, array: false }],
      'default-param-last': 'error',
      // coordinates, an index, a sort's two sides and an event may have short names
      'id-length': ['error', { min: 2, exceptions: ['x', 'y', 'i', 'a', 'b', 'e'] }],
      // small functions that do one thing
      complexity: ['error', 12],
      'max-params': ['error', 4],
      'max-lines-per-function': [
        'error',
        { max: 60, skipBlankLines: true, skipComments: true },
      ],
    },
  },
];
