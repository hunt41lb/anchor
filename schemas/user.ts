// @/schemas/user.ts

import * as z from "zod";
import { UserRole } from "@prisma/client";
import { VALIDATION_CONSTRAINTS, VALIDATION_MESSAGES, USERNAME_REGEX } from "@/utils/auth/validation";

// User Schema Validation
export const UserSchema = z.object({
  id: z.cuid(),
  username: z.string()
    .min(VALIDATION_CONSTRAINTS.user.username.min, {
      message: VALIDATION_MESSAGES.user.username.min,
    })
    .max(VALIDATION_CONSTRAINTS.user.username.max, {
      message: VALIDATION_MESSAGES.user.username.max,
    })
    .regex(USERNAME_REGEX, {
      message: VALIDATION_MESSAGES.user.username.invalid,
    })
    .nullable(),
  name: z.string()
    .min(VALIDATION_CONSTRAINTS.user.name.min, {
      message: VALIDATION_MESSAGES.user.name.required,
    })
    .max(VALIDATION_CONSTRAINTS.user.name.max, {
      message: VALIDATION_MESSAGES.user.name.max,
    })
    .nullable(),
  email: z.email({
    message: VALIDATION_MESSAGES.user.email.invalid,
  }).pipe(z.string().max(VALIDATION_CONSTRAINTS.user.email.max, {
    message: VALIDATION_MESSAGES.user.email.max,
  })),
  emailVerified: z.date().nullable(),
  image: z.url().nullable(),
  password: z.string()
    .min(VALIDATION_CONSTRAINTS.user.password.min, {
      message: VALIDATION_MESSAGES.user.password.min,
    })
    .max(VALIDATION_CONSTRAINTS.user.password.max, {
      message: VALIDATION_MESSAGES.user.password.max,
    })
    .nullable(),
  role: z.enum([UserRole.USER, UserRole.ADMIN]),
  lastLogin: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// For profile updates
export const UpdateUserSchema = z.object({
  id: z.cuid(),
  username: z.string()
    .min(VALIDATION_CONSTRAINTS.user.username.min, { // Fixed: Now consistent with UserSchema (min 3)
      message: VALIDATION_MESSAGES.user.username.min,
    })
    .max(VALIDATION_CONSTRAINTS.user.username.max, {
      message: VALIDATION_MESSAGES.user.username.max,
    })
    .regex(USERNAME_REGEX, {
      message: VALIDATION_MESSAGES.user.username.invalid,
    })
    .optional(),
  name: z.string()
    .min(VALIDATION_CONSTRAINTS.user.name.min, {
      message: VALIDATION_MESSAGES.user.name.required,
    })
    .max(VALIDATION_CONSTRAINTS.user.name.max, {
      message: VALIDATION_MESSAGES.user.name.max,
    })
    .optional(),
  email: z.email({
    message: VALIDATION_MESSAGES.user.email.invalid,
  }).pipe(z.string().max(VALIDATION_CONSTRAINTS.user.email.max, { // Fixed: Now consistent 255 max
    message: VALIDATION_MESSAGES.user.email.max,
  })).optional(),
  image: z.url().optional(),
  role: z.enum([UserRole.USER, UserRole.ADMIN]).optional(),
}).partial().required({ id: true });

// For showing user info to OTHER users (safe public data)
export const PublicUserSchema = UserSchema.pick({
  id: true,
  name: true,
  username: true,
  image: true,
});

export type User = z.infer<typeof UserSchema>;
export type UpdateUser = z.infer<typeof UpdateUserSchema>;
export type PublicUser = z.infer<typeof PublicUserSchema>;
