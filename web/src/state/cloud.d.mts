import type { LearnerState } from '../types'

export const ACCOUNT_KEY: string
export const PENDING_KEY: string
export class AccountError extends Error { code: string }
export function sameState(a: unknown, b: unknown): boolean
export interface TokenLink { kind: 'confirmed' | 'recovery'; token: string; refreshToken: string; expiresIn: number }
export type EmailLink = { kind: 'expired' } | TokenLink
export function readEmailLink(hash: string): EmailLink | null
export interface Cloud {
  account(): { userId: string; email: string } | null
  pendingEmail(): string
  signUp(email: string, password: string, returnTo: string): Promise<'signed-in' | 'check-email'>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  requestReset(email: string, returnTo: string): Promise<void>
  resend(email: string, returnTo: string): Promise<void>
  acceptLink(link: TokenLink): Promise<boolean>
  setPassword(link: TokenLink, password: string): Promise<boolean>
  read(): Promise<{ revision: number; state: LearnerState | null } | null>
  write(revision: number, state: LearnerState): Promise<'saved' | 'conflict' | 'signed-out'>
}
export function createCloud(options: {
  url: string; key: string; storage?: Storage; fetch?: typeof fetch; now?: () => number
}): Cloud
