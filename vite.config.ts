/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
    base: './',
    resolve: {
        alias: {
            '@app': fileURLToPath(new URL('./src', import.meta.url)),
        },
    },
    test: {
        include: ['src/**/*.test.ts'],
    },
    server: {
        port: 8086,
        open: true,
    },
    build: {
        // public/assets is copied to dist/assets; keep bundled JS apart from game art
        assetsDir: 'bundle',
        // Phaser alone is ~1.4 MB minified, so the default 500 kB warning always fires
        chunkSizeWarningLimit: 1500,
        rolldownOptions: {
            output: {
                advancedChunks: {
                    groups: [{ name: 'phaser', test: /node_modules[\\/]phaser/ }],
                },
            },
        },
    },
});
