// App permissions and the org-role → permissions mapping.
//
// Authorization is sourced from the LIVE Membership row via getSessionContext()
// (see lib/guard.ts and the server pages), so a role change takes effect on the
// member's very next request. This module is pure data + helpers, so it is safe
// to import on both the client and the server.

export const PERMISSIONS = [
  "project:read",
  "project:create",
  "project:edit",
  "chat:create",
  "chat:manage", // rename / pin / archive / delete chats
  "document:edit",
  "template:manage", // org custom templates
  "export:create",
  "billing:view",
  "org:manage", // member management + plan changes (admin only)
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const MEMBER_PERMISSIONS: readonly Permission[] = [
  "project:read",
  "project:create",
  "project:edit",
  "chat:create",
  "chat:manage",
  "document:edit",
  "export:create",
];

const MANAGER_PERMISSIONS: readonly Permission[] = [
  ...MEMBER_PERMISSIONS,
  "template:manage",
  "billing:view",
];

// Roles keep the historical `org:` prefix (pre-cutover Membership rows already
// use it). All four are assignable from the member-management UI.
const ROLE_PERMISSIONS: Record<string, readonly Permission[]> = {
  "org:admin": [...MANAGER_PERMISSIONS, "org:manage"],
  "org:manager": MANAGER_PERMISSIONS,
  "org:member": MEMBER_PERMISSIONS,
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
