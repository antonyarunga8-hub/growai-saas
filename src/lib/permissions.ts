export type Role = "OWNER" | "ADMIN" | "EDITOR" | "VIEWER" | "CLIENT";
/**
 * read    – see workspace data          write  – create and edit
 * approve – sign off content            manage – members, connections, settings
 * owner   – delete the workspace        review – the narrow slice clients may see
 */
export type Action = "review" | "read" | "write" | "approve" | "manage" | "owner";

const GRANTS: Record<Role, Action[]> = {
  OWNER: ["review", "read", "write", "approve", "manage", "owner"],
  ADMIN: ["review", "read", "write", "approve", "manage"],
  EDITOR: ["review", "read", "write"],
  VIEWER: ["review", "read"],
  CLIENT: ["review", "approve"],
};
export const can = (role: Role, action: Action) => GRANTS[role].includes(action);
export const ASSIGNABLE_ROLES = ["ADMIN", "EDITOR", "VIEWER", "CLIENT"] as const;
