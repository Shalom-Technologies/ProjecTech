// Plan limits live in packages/schema/src/plans.js (shared with the web app).
import { getPlan } from '@sitebuilder/schema'
export const planFor = (user) => getPlan(user.plan)

export const MAX_CONTENT_BYTES = 512 * 1024 // one site's JSON
export const SNAPSHOT_INTERVAL = 600 // seconds between automatic version copies
export const MAX_VERSIONS = 20
export const UPLOADS_PER_HOUR = 60

// AI. Each plan's monthly allowance is in plans.js (`ai`). These guard the wallet.
// The short planning steps (questions, design concepts) cost a fraction of a site, so they have their own, looser, limit.
export const AI_LIGHT_PER_HOUR = 24
export const AI_REQUESTS_PER_HOUR = 30 // per user
export const AI_DEFAULT_DAILY_CAP = 300 // all users together; override with the AI_DAILY_CAP variable
