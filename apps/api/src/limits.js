// Plan limits. All adjustable; billing (Phase 11) will set users.plan.
const MB = 1024 * 1024
export const PLANS = {
  free: { sites: 1, pages: 1, storageBytes: 25 * MB, maxImageBytes: 3 * MB, ai: { generate: 1, edit: 10 } },
  starter: { sites: 3, pages: 10, storageBytes: 1024 * MB, maxImageBytes: 8 * MB, ai: { generate: 10, edit: 200 } },
  pro: { sites: 10, pages: 30, storageBytes: 5120 * MB, maxImageBytes: 10 * MB, ai: { generate: 30, edit: 600 } },
}
export const planFor = (user) => PLANS[user.plan] || PLANS.free

export const MAX_CONTENT_BYTES = 512 * 1024 // one site's JSON
export const SNAPSHOT_INTERVAL = 600 // seconds between automatic version copies
export const MAX_VERSIONS = 20
export const UPLOADS_PER_HOUR = 60

// AI. Each plan's monthly allowance is in PLANS above (`ai`). These guard the wallet.
export const AI_REQUESTS_PER_HOUR = 30 // per user
export const AI_DEFAULT_DAILY_CAP = 300 // all users together; override with the AI_DAILY_CAP variable
