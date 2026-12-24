import type { AuthError } from '@supabase/supabase-js'

/** True when this device has Face ID, a fingerprint reader or a screen lock the browser can use. */
export async function deviceSupportsPasskeys(): Promise<boolean> {
  try {
    return (
      typeof window !== 'undefined' &&
      !!window.PublicKeyCredential &&
      (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
    )
  } catch {
    return false
  }
}

/** A message for the person, or '' when they simply closed the prompt. */
export function passkeyErrorMessage(error: Pick<AuthError, 'message' | 'code'> & { cause?: unknown }): string {
  const cause = error.cause as { name?: string } | undefined
  if (
    cause?.name === 'NotAllowedError' ||
    cause?.name === 'AbortError' ||
    error.code === 'ERROR_CEREMONY_ABORTED'
  ) return ''

  switch (error.code) {
    case 'passkey_disabled':
      return "Face ID and fingerprint sign-in isn't switched on yet. Please use your password."
    case 'webauthn_credential_exists':
    case 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED':
      return 'This device is already set up.'
    case 'webauthn_credential_not_found':
      return 'This device is no longer set up for your account. Sign in with your password, then add it again in Settings.'
    case 'too_many_passkeys':
      return 'You have reached the limit. Remove a device you no longer use first.'
    default:
      return "That didn't work. Please try again, or use your password."
  }
}

const OFFER_KEY = 'rooh:passkey-offer-closed'

export function offerWasClosed(): boolean {
  try { return localStorage.getItem(OFFER_KEY) === '1' } catch { return false }
}

export function closeOffer() {
  try { localStorage.setItem(OFFER_KEY, '1') } catch {}
}
