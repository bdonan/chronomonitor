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
    },
  },
];
