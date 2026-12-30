/** Every permission the app knows about. Adding one here and checking it in code is all it takes. */
export const PERMISSIONS = [
  { key: 'documents.read', label: 'View documents', group: 'Documents' },
  { key: 'documents.create', label: 'Create documents', group: 'Documents' },
  { key: 'documents.edit', label: 'Edit documents', group: 'Documents' },
  { key: 'documents.publish', label: 'Publish documents', group: 'Documents' },
  { key: 'documents.delete', label: 'Delete documents', group: 'Documents' },
  { key: 'audit.read', label: 'View the audit log', group: 'Administration' },
  { key: 'roles.manage', label: 'Change role permissions', group: 'Administration' },
] as const;

export type Permission = (typeof PERMISSIONS)[number]['key'];

export const ROLES = [
  { id: 'admin', name: 'Admin', description: 'Runs the workspace' },
  { id: 'editor', name: 'Editor', description: 'Writes and edits documents' },
  { id: 'viewer', name: 'Viewer', description: 'Reads published work' },
] as const;

export const DEFAULT_GRANTS: Record<string, Permission[]> = {
  admin: PERMISSIONS.map((p) => p.key),
  editor: ['documents.read', 'documents.create', 'documents.edit'],
  viewer: ['documents.read'],
};

export const USERS = [
  { id: 'asha', name: 'Asha Verma', title: 'Head of Content', roleId: 'admin' },
  { id: 'ravi', name: 'Ravi Menon', title: 'Staff Writer', roleId: 'editor' },
  { id: 'meera', name: 'Meera Iyer', title: 'Reviewer', roleId: 'viewer' },
] as const;
