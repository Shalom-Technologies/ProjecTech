// Plan limits. All adjustable; billing (Phase 11) will set users.plan.
const MB = 1024 * 1024
export const PLANS = {
  free: { sites: 1, pages: 1, storageBytes: 25 * MB, maxImageBytes: 3 * MB },
  starter: { sites: 3, pages: 10, storageBytes: 1024 * MB, maxImageBytes: 8 * MB },
  pro: { sites: 10, pages: 30, storageBytes: 5120 * MB, maxImageBytes: 10 * MB },
}
export const planFor = (user) => PLANS[user.plan] || PLANS.free

export const MAX_CONTENT_BYTES = 512 * 1024 // one site's JSON
export const SNAPSHOT_INTERVAL = 600 // seconds between automatic version copies
export const MAX_VERSIONS = 20
export const UPLOADS_PER_HOUR = 60
