// App permissions and the Clerk-org-role → permissions mapping.
//
// Authorization is sourced from Clerk's LIVE session role (see lib/guard.ts and
// the server pages), never from the local Membership mirror. This module is pure
// data + helpers, so it is safe to import on both the client and the server.

export const PERMISSIONS = [
  "project:read",
  "project:create",
  "project:edit",
  "org:manage", // billing / member management (admin only) — used from 1.3 on
] as const;

export type Permission = (typeof PERMISSIONS)[number];

// Clerk's default roles are `org:admin` and `org:member`. `org:viewer` is defined
// here but only becomes assignable once a custom "viewer" role is added in the
// Clerk dashboard — until then it is inert.
const ROLE_PERMISSIONS: Record<string, readonly Permission[]> = {
  "org:admin": ["project:read", "project:create", "project:edit", "org:manage"],
  "org:member": ["project:read", "project:create", "project:edit"],
  "org:viewer": ["project:read"],
};

export function permissionsForRole(
  role: string | null | undefined
): readonly Permission[] {
  if (!role) return [];
  return ROLE_PERMISSIONS[role] ?? [];
}

export function roleCan(
  role: string | null | undefined,
  permission: Permission
): boolean {
  return permissionsForRole(role).includes(permission);
}
