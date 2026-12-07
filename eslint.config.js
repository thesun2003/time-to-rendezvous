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
    // The rules engine must stay pure: no Phaser, no MobX, nothing from outside src/engine
    {
        files: ['src/engine/*.ts'],
        rules: {
            'no-restricted-imports': ['error', { patterns: ['phaser', 'phaser/*', 'mobx', 'mobx/*', '@app/*', '../*'] }],
        },
    },
    {
        files: ['src/engine/testing/**/*.ts'],
        rules: {
            'no-restricted-imports': ['error', { patterns: ['phaser', 'phaser/*', 'mobx', 'mobx/*', '@app/*', '../../*'] }],
        },
    },
);
