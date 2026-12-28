import type { Access, FieldAccess } from 'payload'

export const ROLES = ['reporter', 'sub_editor', 'editor', 'admin'] as const
export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  reporter: 'रिपोर्टर',
  sub_editor: 'उप-संपादक',
  editor: 'संपादक',
  admin: 'एडमिन',
}

type MaybeUser = { role?: unknown; disabled?: unknown } | null | undefined

/** The role of a working account, or null for visitors and switched-off accounts. */
export function roleOf(user: MaybeUser): Role | null {
  if (!user || user.disabled) return null
  return ROLES.find((role) => role === user.role) ?? null
}

/** True if the user has this role or a higher one. */
export function atLeast(user: MaybeUser, minimum: Role): boolean {
  const role = roleOf(user)
  return role !== null && ROLES.indexOf(role) >= ROLES.indexOf(minimum)
}

export const allow =
  (minimum: Role): Access =>
  ({ req }) =>
    atLeast(req.user, minimum)

export const allowField =
  (minimum: Role): FieldAccess =>
  ({ req }) =>
    atLeast(req.user, minimum)

export const anyone: Access = () => true

/**
 * For what readers see on the website. The pages read inside the server, so visitors never need the
 * open address /api/…, where anybody could fetch everything at once. Staff use it in the newsroom.
 */
export const staffAndSite: Access = ({ req }) =>
  roleOf(req.user) !== null || req.payloadAPI === 'local'
export const nobody: Access = () => false

/** For the admin menu: hides a collection the user cannot work with. */
export const hiddenBelow =
  (minimum: Role) =>
  ({ user }: { user: unknown }) =>
    !atLeast(user as MaybeUser, minimum)
