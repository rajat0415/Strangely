import { io } from 'socket.io-client'

import { API_BASE_URL } from './api.js'

/** Single shared Socket.IO connection for the app. The server now requires
 * a valid session cookie to authenticate the connection (Phase 3), so this
 * only connects once session init has succeeded — see SessionGate.jsx. */
export const socket = io(API_BASE_URL, {
  autoConnect: false,
  withCredentials: true,
})
