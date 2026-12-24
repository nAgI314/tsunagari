import type { Express } from "express"
import type { ScheduleEvent } from "../../../../shared/src/index"
import { validateCreateEventInput } from "../../../../shared/src/index"
import AppDataSource from "../../data-source"
import ScheduleAdjustment from "../../entities/ScheduleAdjustment"
import ScheduleCandidateEntity from "../../entities/ScheduleCandidate"
import { getSessionUserId } from "../session"
import { matchCandidateSlots, toScheduleEvent } from "./common"

export const registerUpdateEventRoute = (
  app: Express,
  inMemoryEvents: Map<string, ScheduleEvent>,
  inMemoryEventOwnerIds: Map<string, string>,
) => {
  app.put("/api/events/:id", async (req, res) => {
    const parsed = validateCreateEventInput(req.body)
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.message })
      return
    }

    const userId = getSessionUserId(req)
    if (!userId) {
      res.status(401).json({ error: "Login required." })
      return
    }

    try {
      if (AppDataSource.isInitialized) {
        const result = await AppDataSource.transaction(async (manager) => {
          const repository = manager.getRepository(ScheduleAdjustment)
          // 親の行をロック（eager な candidates を join させない）
          const locked = await repository.findOne({
            where: { id: req.params.id },
            loadEagerRelations: false,
            lock: { mode: "pessimistic_write" },
          })
          if (!locked) {
            return { status: 404, body: { error: "Event not found." } }
          }
          if (locked.ownerUserId !== userId) {
            return { status: 403, body: { error: "Only the event creator can edit this event." } }
          }

          const event = await repository.findOne({
            where: { id: req.params.id },
            relations: { candidates: true },
          })
          if (!event) {
            return { status: 404, body: { error: "Event not found." } }
          }

          event.title = parsed.value.title
          event.organizerName = parsed.value.organizerName
          event.description = parsed.value.description ?? null
          event.responseDeadline = parsed.value.responseDeadline
            ? new Date(parsed.value.responseDeadline)
            : null

          const matched = matchCandidateSlots(event.candidates, parsed.value.candidates)
          event.candidates = parsed.value.candidates.map((slot, index) => {
            const reused = matched[index]
            if (reused) {
              return reused
            }
            return Object.assign(new ScheduleCandidateEntity(), {
              id: crypto.randomUUID(),
              adjustmentId: event.id,
              start: new Date(slot.start),
              end: new Date(slot.end),
            })
          })

          const saved = await repository.save(event)
          return { status: 200, body: { event: toScheduleEvent(saved) } }
        })

        res.status(result.status).json(result.body)
        return
      }

      const current = inMemoryEvents.get(req.params.id)
      if (!current) {
        res.status(404).json({ error: "Event not found." })
        return
      }
      if (inMemoryEventOwnerIds.get(req.params.id) !== userId) {
        res.status(403).json({ error: "Only the event creator can edit this event." })
        return
      }
      const matched = matchCandidateSlots(current.candidates, parsed.value.candidates)
      const updated: ScheduleEvent = {
        ...current,
        title: parsed.value.title,
        organizerName: parsed.value.organizerName,
        description: parsed.value.description,
        responseDeadline: parsed.value.responseDeadline,
        candidates: parsed.value.candidates.map((slot, index) => {
          const reused = matched[index]
          if (reused) {
            return reused
          }
          return {
            id: crypto.randomUUID(),
            start: slot.start,
            end: slot.end,
          }
        }),
      }
      inMemoryEvents.set(updated.id, updated)
      res.json({ event: updated })
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update event."
      res.status(500).json({ error: message })
    }
  })
}
