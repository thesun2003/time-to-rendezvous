import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
    { ignores: ['dist', 'node_modules'] },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
        files: ['**/*.ts'],
        languageOptions: { globals: globals.browser },
    },
    {
        files: ['scripts/**/*.ts'],
        languageOptions: { globals: globals.node },
    },
    // The rules engine must stay pure and deterministic: no Phaser, MobX, browser APIs,
    // randomness or clock, and nothing imported from outside src/engine.
    {
        files: ['src/engine/**/*.ts'],
        rules: {
            'no-restricted-globals': ['error', 'window', 'document', 'navigator', 'localStorage', 'sessionStorage'],
            'no-restricted-properties': ['error',
                { object: 'Math', property: 'random', message: 'Use the seeded RNG in rng.ts.' },
                { object: 'Date', property: 'now', message: 'The engine must not depend on the clock.' },
            ],
            'no-restricted-syntax': ['error',
                { selector: "NewExpression[callee.name='Date']", message: 'The engine must not depend on the clock.' },
            ],
        },
    },
    {
        files: ['src/engine/*.ts'],
        rules: {
            'no-restricted-imports': ['error', { patterns: ['phaser', 'phaser/*', 'mobx', 'mobx/*', '@app/*', '../*'] }],
        },
    },
    {
        // Files one folder down (e.g. testing/) may import from the engine root, but not beyond it.
        files: ['src/engine/*/**/*.ts'],
        rules: {
            'no-restricted-imports': ['error', { patterns: ['phaser', 'phaser/*', 'mobx', 'mobx/*', '@app/*', '../../*'] }],
        },
    },
);
