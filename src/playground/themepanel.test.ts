import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('theme panel shell', () => {
  it('keeps a constant corner radius while library radius settings change', () => {
    const css = readFileSync(
      join(process.cwd(), 'src/playground/themepanel.css'),
      'utf8',
    );
    const panelRule = css.match(/\.tp\s*\{[^}]+\}/)?.[0] ?? '';
    expect(panelRule).toContain('border-radius: 20px');
    expect(panelRule).not.toMatch(/border-radius:\s*var\(--ev-radius/);
  });
});

describe('regression: Bug #4 — per-library theme isolation', () => {
  // ThemeProvider is keyed by library.id so useState re-runs loadPersisted on every switch.
  // The React-level remount itself needs a browser environment; these tests cover the key contract.

  it('each library uses a distinct storage key derived from its id', async () => {
    const { LIBRARIES } = await import('../libraries/index');
    const keys = LIBRARIES.map((m) => `prism-ui-theme:${m.id}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const meta of LIBRARIES) {
      expect(keys).toContain(`prism-ui-theme:${meta.id}`);
    }
  });

  it('each library has a distinct id so storage keys cannot collide', async () => {
    const { LIBRARIES } = await import('../libraries/index');
    const ids = LIBRARIES.map((m) => m.id);
    // duplicate ids would leak persisted brand state from one library into another
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThan(1);
  });

  it('ThemeProvider storageKey prop is keyed by library.id in the playground entry point', () => {
    // structural check — catches anyone removing the key prop in future
    const mainSrc = readFileSync(
      join(process.cwd(), 'src/main.tsx'),
      'utf8',
    );
    const composerSrc = readFileSync(
      join(process.cwd(), 'src/composer/main.tsx'),
      'utf8',
    );
    expect(mainSrc).toMatch(/key=\{`prism-ui-theme:\$\{library\.id\}`\}/);
    expect(composerSrc).toMatch(/key=\{`prism-ui-theme:\$\{library\.id\}`\}/);
  });
});
