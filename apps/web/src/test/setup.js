import '@testing-library/jest-dom/vitest'

if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {}
}

// Node 22+ defines its own experimental global `localStorage`, which
// (without the --localstorage-file flag) evaluates to undefined — and since
// vitest's jsdom environment only overrides globals not already present on
// `global`, this shadows jsdom's own working implementation before any test
// ever runs. Polyfill a minimal in-memory one so persist-backed stores
// (e.g. preferences.store.js's zustand `persist` middleware) work under
// test exactly as they do in a real browser.
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key),
      clear: () => store.clear(),
      key: (index) => Array.from(store.keys())[index] ?? null,
      get length() {
        return store.size
      },
    },
  })
}
