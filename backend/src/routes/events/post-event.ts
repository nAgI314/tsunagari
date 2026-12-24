import type { Express } from "express"
import { type ScheduleEvent, validateCreateEventInput } from "../../../../shared/src/index"
import AppDataSource from "../../data-source"
import ScheduleAdjustment from "../../entities/ScheduleAdjustment"
import ScheduleCandidateEntity from "../../entities/ScheduleCandidate"
import User from "../../entities/User"
import { getSessionUserId } from "../session"
import { buildEvent, toScheduleEvent } from "./common"

export const registerCreateEventRoute = (
  app: Express,
  inMemoryEvents: Map<string, ScheduleEvent>,
  inMemoryEventOwnerIds: Map<string, string>,
) => {
  app.post("/api/events", async (req, res) => {
    const parsed = validateCreateEventInput(req.body)
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.message })
      return
    }

    try {
      if (AppDataSource.isInitialized) {
        const userId = getSessionUserId(req)
        let ownerUserId: string | null = null
        if (userId) {
          const userRepository = AppDataSource.getRepository(User)
          const user = await userRepository.findOneBy({ id: userId })
          ownerUserId = user ? userId : null
        }

        const repository = AppDataSource.getRepository(ScheduleAdjustment)
        const created = repository.create({
          linkId: crypto.randomUUID().replaceAll("-", "").slice(0, 12),
          title: parsed.value.title,
          organizerName: parsed.value.organizerName,
          description: parsed.value.description ?? null,
          responseDeadline: parsed.value.responseDeadline
            ? new Date(parsed.value.responseDeadline)
            : null,
          ownerUserId,
          candidates: parsed.value.candidates.map((slot) =>
            Object.assign(new ScheduleCandidateEntity(), {
              id: crypto.randomUUID(),
              start: new Date(slot.start),
              end: new Date(slot.end),
            }),
          ),
        })
        const saved = await repository.save(created)
        res.status(201).json({ event: toScheduleEvent(saved) })
        return
      }

      const event = buildEvent(parsed.value)
      inMemoryEvents.set(event.id, event)
      const userId = getSessionUserId(req)
      if (userId) {
        inMemoryEventOwnerIds.set(event.id, userId)
      }
      res.status(201).json({ event })
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create event."
      res.status(500).json({ error: message })
    }
  })
}
