import { expect, test } from 'vitest';

// CLAUDE.md: every colour comes from src/board/theme.ts; no colour literals in Phaser code.
const SOURCES: Record<string, string> = import.meta.glob(
    ['../GameObjects/*.ts', '../UI/*.ts', '../app.ts', '../mapScene.ts', '../resourceDeckScene.ts'],
    { query: '?raw', import: 'default', eager: true },
);
const LITERAL = /0x[0-9a-fA-F]{6}\b|['"]#[0-9a-fA-F]{3,8}['"]|rgba?\(/;

test('drawing code takes every colour from the theme', () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(10);
    const found = Object.entries(SOURCES).flatMap(([file, text]) => text.split('\n')
        .map((line, i) => ({ line, at: `${file}:${i + 1}` }))
        .filter(({ line }) => LITERAL.test(line))
        .map(({ at, line }) => `${at}: ${line.trim()}`));
    expect(found).toEqual([]);
});
