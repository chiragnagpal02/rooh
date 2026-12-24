/** Signed out after this long without activity. */
export const IDLE_MINUTES = 15

/** The server allows a little longer, since the browser only checks in once a minute. */
export const SERVER_IDLE_MS = (IDLE_MINUTES + 1) * 60_000

export const ACTIVITY_COOKIE = 'rooh_active'
