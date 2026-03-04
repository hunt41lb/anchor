// @/schemas/auth.ts

import * as z from "zod";
import { VALIDATION_CONSTRAINTS, VALIDATION_MESSAGES, USERNAME_REGEX } from "@/utils/auth/validation";

// Auth related schemas
export const ResetSchema = z.object({
  email: z.email({
    message: VALIDATION_MESSAGES.user.email.required,
  }).pipe(z.string().max(VALIDATION_CONSTRAINTS.user.email.max, {
    message: VALIDATION_MESSAGES.user.email.max,
  })),
});

export const LoginSchema = z.object({
  email: z.email({
    message: VALIDATION_MESSAGES.user.email.required,
  }).pipe(z.string().max(VALIDATION_CONSTRAINTS.user.email.max, {
    message: VALIDATION_MESSAGES.user.email.max,
  })),
  password: z.string().min(1, {
    message: VALIDATION_MESSAGES.user.password.required,
  }),
  code: z.string().optional(),
});

export const RegisterSchema = z.object({
  email: z.email({
    message: VALIDATION_MESSAGES.user.email.required,
  }).pipe(z.string().max(VALIDATION_CONSTRAINTS.user.email.max, {
    message: VALIDATION_MESSAGES.user.email.max,
  })),
  password: z.string()
    .min(VALIDATION_CONSTRAINTS.user.password.min, {
      message: VALIDATION_MESSAGES.user.password.min,
    })
    .max(VALIDATION_CONSTRAINTS.user.password.max, {
      message: VALIDATION_MESSAGES.user.password.max,
    }),
  confirmPassword: z.string(),
  name: z.string()
    .min(VALIDATION_CONSTRAINTS.user.name.min, {
      message: VALIDATION_MESSAGES.user.name.required,
    })
    .max(VALIDATION_CONSTRAINTS.user.name.max, {
      message: VALIDATION_MESSAGES.user.name.max,
    }),
  username: z.string()
    .min(VALIDATION_CONSTRAINTS.user.username.min, {
      message: VALIDATION_MESSAGES.user.username.min,
    })
    .max(VALIDATION_CONSTRAINTS.user.username.max, {
      message: VALIDATION_MESSAGES.user.username.max,
    })
    .regex(USERNAME_REGEX, {
      message: VALIDATION_MESSAGES.user.username.invalid,
    }), // ✅ Add username field
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

export const NewPasswordSchema = z.object({
  password: z.string()
    .min(VALIDATION_CONSTRAINTS.user.password.min, {
      message: VALIDATION_MESSAGES.user.password.min,
    })
    .max(VALIDATION_CONSTRAINTS.user.password.max, {
      message: VALIDATION_MESSAGES.user.password.max,
    }),
});
