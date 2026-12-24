import type { Request } from "express"

export const getSessionUserId = (req: Request): string | null => {
  const userId = req.session?.userId
  return typeof userId === "string" ? userId : null
}
