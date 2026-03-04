// @/schemas/workspace.ts

import * as z from "zod";
import { WorkspaceRole, WorkspaceVisibility } from "@prisma/client";

// =====================================
// Validation Constants
// =====================================

export const WORKSPACE_VALIDATION_CONSTRAINTS = {
  workspace: {
    name: {
      min: 1,
      max: 100,
    },
    slug: {
      min: 3,
      max: 100,
    },
    description: {
      max: 500,
    },
    icon: {
      max: 50,
    },
  },
  invite: {
    email: {
      max: 255,
    },
    expirationDays: 7, // Invites expire after 7 days
  },
} as const;

export const WORKSPACE_VALIDATION_MESSAGES = {
  workspace: {
    name: {
      required: "Workspace name is required",
      min: `Workspace name must be at least ${WORKSPACE_VALIDATION_CONSTRAINTS.workspace.name.min} character`,
      max: `Workspace name must not exceed ${WORKSPACE_VALIDATION_CONSTRAINTS.workspace.name.max} characters`,
    },
    slug: {
      required: "Workspace slug is required",
      min: `Slug must be at least ${WORKSPACE_VALIDATION_CONSTRAINTS.workspace.slug.min} characters`,
      max: `Slug must not exceed ${WORKSPACE_VALIDATION_CONSTRAINTS.workspace.slug.max} characters`,
      invalid: "Slug can only contain lowercase letters, numbers, and hyphens",
      reserved: "This slug is reserved and cannot be used",
    },
    description: {
      max: `Description must not exceed ${WORKSPACE_VALIDATION_CONSTRAINTS.workspace.description.max} characters`,
    },
    icon: {
      max: `Icon must not exceed ${WORKSPACE_VALIDATION_CONSTRAINTS.workspace.icon.max} characters`,
    },
    visibility: {
      invalid: "Visibility must be PUBLIC or PRIVATE",
    },
  },
  member: {
    role: {
      invalid: "Role must be READ, WRITE, or ADMIN",
    },
    notFound: "User is not a member of this workspace",
    alreadyMember: "User is already a member of this workspace",
    cannotRemoveCreator: "Cannot remove the workspace creator",
    insufficientPermissions: "Insufficient permissions for this action",
  },
  invite: {
    email: {
      required: "Email is required",
      invalid: "Please enter a valid email address",
      max: `Email must not exceed ${WORKSPACE_VALIDATION_CONSTRAINTS.invite.email.max} characters`,
    },
    alreadyMember: "User is already a member of this workspace",
    alreadyInvited: "User has already been invited to this workspace",
    expired: "This invitation has expired",
    notFound: "Invitation not found",
  },
} as const;

// =====================================
// Regex Patterns
// =====================================

// Slug regex: lowercase letters, numbers, hyphens (no consecutive hyphens, no start/end hyphens)
export const WORKSPACE_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Reserved slugs that cannot be used
export const RESERVED_SLUGS = [
  'api', 'admin', 'www', 'app', 'mail', 'ftp', 'localhost',
  'dashboard', 'settings', 'profile', 'help', 'support',
  'about', 'contact', 'terms', 'privacy', 'security',
  'workspace', 'workspaces', 'user', 'users', 'auth',
  'login', 'register', 'signup', 'signin', 'logout',
  'public', 'private', 'new', 'create', 'edit', 'delete',
  'archive', 'archived', 'trash', 'billing', 'account',
];

// Create a Set for O(1) lookup performance
const RESERVED_SLUGS_SET = new Set<string>(RESERVED_SLUGS);

// =====================================
// Workspace Values
// =====================================

export const WORKSPACE_VALUES = {
  visibilities: [WorkspaceVisibility.PUBLIC, WorkspaceVisibility.PRIVATE] as const,
  roles: [WorkspaceRole.READ, WorkspaceRole.WRITE, WorkspaceRole.ADMIN] as const,
} as const;

// =====================================
// Core Schemas
// =====================================

// Base Workspace Schema (for validation)
export const WorkspaceSchema = z.object({
  id: z.cuid(),
  slug: z.string()
    .min(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.slug.min, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.min,
    })
    .max(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.slug.max, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.max,
    })
    .regex(WORKSPACE_SLUG_REGEX, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.invalid,
    })
    .refine((slug) => !RESERVED_SLUGS_SET.has(slug), {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.reserved,
    }),
  name: z.string()
    .min(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.name.min, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.name.required,
    })
    .max(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.name.max, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.name.max,
    }),
  description: z.string()
    .max(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.description.max, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.description.max,
    })
    .nullable(),
  icon: z.string()
    .max(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.icon.max, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.icon.max,
    })
    .nullable(),
  visibility: z.enum(WORKSPACE_VALUES.visibilities, {
    message: WORKSPACE_VALIDATION_MESSAGES.workspace.visibility.invalid,
  }),
  createdBy: z.cuid(),
  archivedAt: z.date().nullable(),
  deletedAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// =====================================
// Operation Schemas
// =====================================

// Create Workspace Schema
export const CreateWorkspaceSchema = z.object({
  name: z.string()
    .min(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.name.min, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.name.required,
    })
    .max(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.name.max, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.name.max,
    }),
  slug: z.string()
    .min(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.slug.min, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.min,
    })
    .max(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.slug.max, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.max,
    })
    .regex(WORKSPACE_SLUG_REGEX, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.invalid,
    })
    .refine((slug) => !RESERVED_SLUGS_SET.has(slug), {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.reserved,
    }),
  description: z.string()
    .max(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.description.max, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.description.max,
    })
    .optional(),
  icon: z.string()
    .max(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.icon.max, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.icon.max,
    })
    .optional(),
  visibility: z.enum(WORKSPACE_VALUES.visibilities, {
    message: WORKSPACE_VALIDATION_MESSAGES.workspace.visibility.invalid,
  }).default(WorkspaceVisibility.PRIVATE),
});

// Update Workspace Schema
export const UpdateWorkspaceSchema = z.object({
  name: z.string()
    .min(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.name.min, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.name.required,
    })
    .max(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.name.max, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.name.max,
    })
    .optional(),
  slug: z.string()
    .min(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.slug.min, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.min,
    })
    .max(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.slug.max, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.max,
    })
    .regex(WORKSPACE_SLUG_REGEX, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.invalid,
    })
    .refine((slug) => !RESERVED_SLUGS_SET.has(slug), {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.slug.reserved,
    })
    .optional(),
  description: z.string()
    .max(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.description.max, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.description.max,
    })
    .nullable()
    .optional(),
  icon: z.string()
    .max(WORKSPACE_VALIDATION_CONSTRAINTS.workspace.icon.max, {
      message: WORKSPACE_VALIDATION_MESSAGES.workspace.icon.max,
    })
    .nullable()
    .optional(),
  visibility: z.enum(WORKSPACE_VALUES.visibilities, {
    message: WORKSPACE_VALIDATION_MESSAGES.workspace.visibility.invalid,
  }).optional(),
});

// =====================================
// Member Management Schemas
// =====================================

// Workspace Member Schema
export const WorkspaceMemberSchema = z.object({
  id: z.cuid(),
  workspaceId: z.cuid(),
  userId: z.cuid(),
  role: z.enum(WORKSPACE_VALUES.roles, {
    message: WORKSPACE_VALIDATION_MESSAGES.member.role.invalid,
  }),
  joinedAt: z.date(),
  updatedAt: z.date(),
  invitedBy: z.cuid().nullable(),
});

// Update Member Role Schema
export const UpdateMemberRoleSchema = z.object({
  role: z.enum(WORKSPACE_VALUES.roles, {
    message: WORKSPACE_VALIDATION_MESSAGES.member.role.invalid,
  }),
});

// =====================================
// Invite Management Schemas
// =====================================

// Workspace Invite Schema
export const WorkspaceInviteSchema = z.object({
  id: z.cuid(),
  workspaceId: z.cuid(),
  email: z.email({
    message: WORKSPACE_VALIDATION_MESSAGES.invite.email.invalid,
  }).pipe(z.string().max(WORKSPACE_VALIDATION_CONSTRAINTS.invite.email.max, {
    message: WORKSPACE_VALIDATION_MESSAGES.invite.email.max,
  })),
  role: z.enum(WORKSPACE_VALUES.roles, {
    message: WORKSPACE_VALIDATION_MESSAGES.member.role.invalid,
  }),
  invitedBy: z.cuid(),
  acceptedAt: z.date().nullable(),
  expiresAt: z.date(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// Create Invite Schema
export const CreateInviteSchema = z.object({
  email: z.email({
    message: WORKSPACE_VALIDATION_MESSAGES.invite.email.invalid,
  }).pipe(z.string().max(WORKSPACE_VALIDATION_CONSTRAINTS.invite.email.max, {
    message: WORKSPACE_VALIDATION_MESSAGES.invite.email.max,
  })),
  role: z.enum(WORKSPACE_VALUES.roles, {
    message: WORKSPACE_VALIDATION_MESSAGES.member.role.invalid,
  }).default(WorkspaceRole.READ),
});

// =====================================
// Lookup Schemas
// =====================================

// Workspace Lookup Schema (by ID or slug)
export const WorkspaceLookupSchema = z.union([
  z.object({ id: z.cuid() }),
  z.object({ slug: z.string().min(1) }),
]);

// =====================================
// Export Types
// =====================================

export type Workspace = z.infer<typeof WorkspaceSchema>;
export type CreateWorkspace = z.infer<typeof CreateWorkspaceSchema>;
export type UpdateWorkspace = z.infer<typeof UpdateWorkspaceSchema>;
export type WorkspaceMember = z.infer<typeof WorkspaceMemberSchema>;
export type UpdateMemberRole = z.infer<typeof UpdateMemberRoleSchema>;
export type WorkspaceInvite = z.infer<typeof WorkspaceInviteSchema>;
export type CreateInvite = z.infer<typeof CreateInviteSchema>;
export type WorkspaceLookup = z.infer<typeof WorkspaceLookupSchema>;

// =====================================
// Helper Functions
// =====================================

// Generate slug from name
export function generateSlugFromName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single
    .replace(/^-|-$/g, ''); // Remove leading/trailing hyphens
}

// Validate slug availability (use in API)
export function isSlugReserved(slug: string): boolean {
  return RESERVED_SLUGS_SET.has(slug);
}

// Check if user can perform action based on role
export function canPerformAction(userRole: WorkspaceRole, requiredRole: WorkspaceRole): boolean {
  const roleHierarchy = {
    [WorkspaceRole.READ]: 1,
    [WorkspaceRole.WRITE]: 2,
    [WorkspaceRole.ADMIN]: 3,
  };

  return roleHierarchy[userRole] >= roleHierarchy[requiredRole];
}
