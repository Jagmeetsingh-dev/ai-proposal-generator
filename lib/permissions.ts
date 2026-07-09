// App permissions and the Clerk-org-role → permissions mapping.
//
// Authorization is sourced from Clerk's LIVE session role (see lib/guard.ts and
// the server pages), never from the local Membership mirror. This module is pure
// data + helpers, so it is safe to import on both the client and the server.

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

// Clerk's default roles are `org:admin` and `org:member`. `org:manager` and
// `org:viewer` are defined here but only become assignable once the matching
// custom roles are created in the Clerk dashboard — until then they are inert.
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
