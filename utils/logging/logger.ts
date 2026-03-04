// @/utils/logging/logger.ts

// Define types for logging data
type LogData =
  | string
  | number
  | boolean
  | null
  | undefined
  | Error
  | Record<string, unknown>
  | unknown[]
  | unknown

export const logger = {
  error: (message: string, error?: LogData) => {
    console.error(`🔴 ERROR: ${message}`, error ?? "")
  },

  warn: (message: string, data?: LogData) => {
    console.warn(`🟡 WARNING: ${message}`, data ?? "")
  },

  info: (message: string, data?: LogData) => {
    console.info(`🔵 INFO: ${message}`, data ?? "")
  },

  success: (message: string, data?: LogData) => {
    console.log(`🟢 SUCCESS: ${message}`, data ?? "")
  },

  auth: (message: string, error?: LogData) => {
    console.error(`🔐 AUTH ERROR: ${message}`, error ?? "")
  },
}
