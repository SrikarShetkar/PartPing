import { createApp } from './app.js'

// Vercel invokes the Express application directly; the local dev server
// remains in server.ts and continues to listen on PORT.
export default createApp()
