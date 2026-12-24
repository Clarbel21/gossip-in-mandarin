import type { LearnerState } from '../types'

export const ACCOUNT_KEY: string
export class AccountError extends Error {}
export function sameState(a: unknown, b: unknown): boolean
export type EmailLink = { kind: 'expired' } | { kind: 'confirmed' } | { kind: 'recovery'; token: string }
export function readEmailLink(hash: string): EmailLink | null
export interface Cloud {
  account(): { userId: string; email: string } | null
  signUp(email: string, password: string, returnTo: string): Promise<'signed-in' | 'check-email'>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  requestReset(email: string, returnTo: string): Promise<void>
  setPassword(token: string, password: string): Promise<void>
  read(): Promise<{ revision: number; state: LearnerState | null } | null>
  write(revision: number, state: LearnerState): Promise<'saved' | 'conflict' | 'signed-out'>
}
export function createCloud(options: {
  url: string; key: string; storage?: Storage; fetch?: typeof fetch; now?: () => number
}): Cloud
