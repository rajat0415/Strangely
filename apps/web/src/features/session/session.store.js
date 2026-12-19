import { create } from 'zustand'

import { initSession } from './session.service.js'

// Module-level, not store state: guards against duplicate init() calls
// across React 18 StrictMode's double-invoke and any other concurrent
// callers, regardless of how many components call init().
let initPromise = null

export const useSessionStore = create((set, get) => ({
  status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
  session: null,
  error: null,

  async init() {
    if (get().status === 'loading' || get().status === 'ready') return
    if (initPromise) return initPromise

    set({ status: 'loading', error: null })

    initPromise = initSession()
      .then((session) => {
        set({ status: 'ready', session, error: null })
      })
      .catch((err) => {
        set({ status: 'error', error: err.message, session: null })
      })
      .finally(() => {
        initPromise = null
      })

    return initPromise
  },

  /** Allows retrying after a failed init without a full page reload. */
  retry() {
    set({ status: 'idle', error: null })
    return get().init()
  },

  clear() {
    initPromise = null
    set({ status: 'idle', session: null, error: null })
  },
}))
