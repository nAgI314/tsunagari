import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test"
import request from "supertest"
import { createApp } from "./index"
import User from "./src/entities/User"

const originalFetch = globalThis.fetch
const TEST_GOOGLE_CLIENT_ID = "test-client-id.apps.googleusercontent.com"

type GoogleTokenInfoMock = {
  aud?: unknown
  sub?: unknown
  email?: unknown
}

const mockGoogleUserInfo = (
  payload: { sub?: unknown; email?: unknown; name?: unknown },
  tokenInfo: GoogleTokenInfoMock = {
    aud: TEST_GOOGLE_CLIENT_ID,
    sub: payload.sub,
    email: payload.email,
  }
) => {
  globalThis.fetch = mock(() =>
    Promise.resolve(
      new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/json" } })
    )
  ) as unknown as typeof fetch
  return async () => tokenInfo
}

type GoogleAccount = { sub: string; email: string; name?: string }

const mockGoogleUsers = (accounts: Record<string, GoogleAccount>) => {
  globalThis.fetch = mock(
    (_input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const headers = new Headers(init?.headers)
      const accessToken = (headers.get("authorization") ?? "").replace(/^Bearer\s+/, "")
      const account = accounts[accessToken]
      if (!account) {
        return Promise.resolve(
          new Response("{}", { status: 401, headers: { "content-type": "application/json" } })
        )
      }
      return Promise.resolve(
        new Response(JSON.stringify(account), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      )
    }
  ) as unknown as typeof fetch

  return async (accessToken: string): Promise<GoogleTokenInfoMock> => {
    const account = accounts[accessToken]
    return {
      aud: TEST_GOOGLE_CLIENT_ID,
      sub: account?.sub,
      email: account?.email,
    }
  }
}

const createUserRepositoryMock = () => {
  const users = new Map<string, User>()

  return {
    create(payload: { googleId: string; email: string; name?: string }) {
      const user = new User()
      user.id = crypto.randomUUID()
      user.googleId = payload.googleId
      user.email = payload.email
      user.name = payload.name ?? null
      return user
    },
    async save(user: User) {
      users.set(user.id, user)
      return user
    },
    async findOneBy(where: Record<string, unknown>) {
      if (typeof where.id === "string") {
        return users.get(where.id) ?? null
      }
      if (typeof where.googleId === "string") {
        return Array.from(users.values()).find((u) => u.googleId === where.googleId) ?? null
      }
      return null
    },
    async find() {
      return Array.from(users.values())
    },
    async remove(user: User) {
      users.delete(user.id)
      return user
    },
  }
}

describe("backend api", () => {
  const originalNodeEnv = process.env.NODE_ENV
  const originalDevApiEnabled = process.env.DEV_API_ENABLED
  const originalSessionSecret = process.env.SESSION_SECRET
  const originalGoogleClientId = process.env.GOOGLE_CLIENT_ID

  beforeEach(() => {
    process.env.NODE_ENV = "development"
    process.env.DEV_API_ENABLED = "true"
    process.env.SESSION_SECRET = "test-session-secret"
    process.env.GOOGLE_CLIENT_ID = TEST_GOOGLE_CLIENT_ID
    process.env.SESSION_STORE = "memory"
  })

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv
    process.env.DEV_API_ENABLED = originalDevApiEnabled
    process.env.SESSION_SECRET = originalSessionSecret
    if (originalGoogleClientId === undefined) {
      delete process.env.GOOGLE_CLIENT_ID
    } else {
      process.env.GOOGLE_CLIENT_ID = originalGoogleClientId
    }
    delete process.env.SESSION_STORE
    globalThis.fetch = originalFetch
  })

  test("GET /health returns ok", async () => {
    const app = createApp(createUserRepositoryMock())
    const res = await request(app).get("/health")
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: "ok" })
  })

  test("POST /api/events creates event", async () => {
    const app = createApp(createUserRepositoryMock())
    const res = await request(app).post("/api/events").send({
      title: "初回打ち合わせ",
      organizerName: "Kenta",
      candidates: [
        { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
      ],
    })

    expect(res.status).toBe(201)
    expect(res.body.event.title).toBe("初回打ち合わせ")
    expect(res.body.event.organizerName).toBe("Kenta")
    expect(res.body.event.linkId.length).toBe(12)
  })

  test("POST /api/events stores a response deadline and returns it by link", async () => {
    const app = createApp(createUserRepositoryMock())
    const created = await request(app).post("/api/events").send({
      title: "期限つき打ち合わせ",
      organizerName: "Kenta",
      responseDeadline: "2026-05-01T12:00:00.000Z",
      candidates: [
        { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
      ],
    })
    expect(created.status).toBe(201)
    expect(created.body.event.responseDeadline).toBe("2026-05-01T12:00:00.000Z")

    const fetched = await request(app).get(`/api/events/by-link/${created.body.event.linkId}`)
    expect(fetched.status).toBe(200)
    expect(fetched.body.event.responseDeadline).toBe("2026-05-01T12:00:00.000Z")
  })

  test("POST /api/events creates an event without a response deadline", async () => {
    const app = createApp(createUserRepositoryMock())
    const created = await request(app).post("/api/events").send({
      title: "期限なし",
      organizerName: "Kenta",
      candidates: [
        { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
      ],
    })
    expect(created.status).toBe(201)
    expect(created.body.event.responseDeadline).toBeUndefined()
  })

  test("POST /api/events rejects an invalid response deadline", async () => {
    const app = createApp(createUserRepositoryMock())
    const res = await request(app).post("/api/events").send({
      title: "不正な期限",
      organizerName: "Kenta",
      responseDeadline: "not-a-date",
      candidates: [
        { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
      ],
    })
    expect(res.status).toBe(400)
    expect(res.body.error).toBe("responseDeadline must be a valid datetime string when provided.")
  })

  test("creator can update and remove a response deadline via PUT", async () => {
    const verifyGoogleToken = mockGoogleUserInfo({ sub: "google-deadline", email: "deadline@example.com" })
    const app = createApp(createUserRepositoryMock(), verifyGoogleToken)
    const agent = request.agent(app)
    await agent.post("/api/auth/verify").send({ accessToken: "dummy" })

    const created = await agent.post("/api/events").send({
      title: "期限つき",
      organizerName: "Kenta",
      responseDeadline: "2026-05-01T12:00:00.000Z",
      candidates: [
        { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
      ],
    })
    expect(created.status).toBe(201)

    const updated = await agent
      .put(`/api/events/${created.body.event.id}`)
      .send({
        title: "期限変更",
        organizerName: "Kenta",
        responseDeadline: "2026-06-02T09:30:00.000Z",
        candidates: [
          { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
        ],
      })
    expect(updated.status).toBe(200)
    expect(updated.body.event.responseDeadline).toBe("2026-06-02T09:30:00.000Z")

    const removed = await agent
      .put(`/api/events/${created.body.event.id}`)
      .send({
        title: "期限削除",
        organizerName: "Kenta",
        candidates: [
          { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
        ],
      })
    expect(removed.status).toBe(200)
    expect(removed.body.event.responseDeadline).toBeUndefined()
  })

  test("PUT /api/events/:id updates event", async () => {
    const verifyGoogleToken = mockGoogleUserInfo({ sub: "google-put", email: "put@example.com" })
    const app = createApp(createUserRepositoryMock(), verifyGoogleToken)
    const agent = request.agent(app)
    await agent.post("/api/auth/verify").send({ accessToken: "dummy" })

    const created = await agent.post("/api/events").send({
      title: "初回打ち合わせ",
      organizerName: "Kenta",
      candidates: [
        { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
      ],
    })
    expect(created.status).toBe(201)

    const updated = await agent
      .put(`/api/events/${created.body.event.id}`)
      .send({
        title: "更新後MTG",
        organizerName: "Hanako",
        candidates: [
          { start: "2026-04-21T11:00:00.000Z", end: "2026-04-21T11:30:00.000Z" },
        ],
      })

    expect(updated.status).toBe(200)
    expect(updated.body.event.id).toBe(created.body.event.id)
    expect(updated.body.event.title).toBe("更新後MTG")
    expect(updated.body.event.organizerName).toBe("Hanako")
    expect(updated.body.event.candidates).toHaveLength(1)
  })

  test("PUT /api/events/:id keeps the id of an unchanged slot and gives new slots new ids", async () => {
    const verifyGoogleToken = mockGoogleUserInfo({ sub: "google-put-slots", email: "slots@example.com" })
    const app = createApp(createUserRepositoryMock(), verifyGoogleToken)
    const agent = request.agent(app)
    await agent.post("/api/auth/verify").send({ accessToken: "dummy" })

    const created = await agent.post("/api/events").send({
      title: "初回打ち合わせ",
      organizerName: "Kenta",
      candidates: [
        { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
        { start: "2026-04-20T11:00:00.000Z", end: "2026-04-20T11:30:00.000Z" },
      ],
    })
    expect(created.status).toBe(201)
    const originalCandidates = created.body.event.candidates as {
      id: string
      start: string
    }[]

    const updated = await agent
      .put(`/api/events/${created.body.event.id}`)
      .send({
        title: "更新後MTG",
        organizerName: "Hanako",
        candidates: [
          { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
          { start: "2026-04-21T09:00:00.000Z", end: "2026-04-21T09:30:00.000Z" },
        ],
      })

    expect(updated.status).toBe(200)
    const updatedCandidates = updated.body.event.candidates as {
      id: string
      start: string
    }[]
    expect(updatedCandidates).toHaveLength(2)

    const kept = updatedCandidates.find((c) => c.start === "2026-04-20T10:00:00.000Z")
    const added = updatedCandidates.find((c) => c.start === "2026-04-21T09:00:00.000Z")
    expect(kept).toBeDefined()
    expect(added).toBeDefined()
    expect(kept!.id).toBe(originalCandidates[0]!.id)
    const originalIds = new Set(originalCandidates.map((c) => c.id))
    expect(originalIds.has(added!.id)).toBe(false)
  })

  test("PUT /api/events/:id returns 401 when not logged in", async () => {
    const app = createApp(createUserRepositoryMock())
    const created = await request(app).post("/api/events").send({
      title: "初回打ち合わせ",
      organizerName: "Kenta",
      candidates: [
        { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
      ],
    })
    expect(created.status).toBe(201)

    const updated = await request(app)
      .put(`/api/events/${created.body.event.id}`)
      .send({
        title: "更新後MTG",
        organizerName: "Hanako",
        candidates: [
          { start: "2026-04-21T11:00:00.000Z", end: "2026-04-21T11:30:00.000Z" },
        ],
      })
    expect(updated.status).toBe(401)
    expect(updated.body.error).toBe("Login required.")
  })

  test("PUT /api/events/:id returns 403 for another user and leaves the event unchanged", async () => {
    const verifyGoogleToken = mockGoogleUsers({
      "token-a": { sub: "google-a", email: "a@example.com" },
      "token-b": { sub: "google-b", email: "b@example.com" },
    })
    const app = createApp(createUserRepositoryMock(), verifyGoogleToken)

    const creator = request.agent(app)
    await creator.post("/api/auth/verify").send({ accessToken: "token-a" })
    const created = await creator.post("/api/events").send({
      title: "元のMTG",
      organizerName: "Kenta",
      candidates: [
        { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
      ],
    })
    expect(created.status).toBe(201)

    const intruder = request.agent(app)
    await intruder.post("/api/auth/verify").send({ accessToken: "token-b" })

    const updated = await intruder
      .put(`/api/events/${created.body.event.id}`)
      .send({
        title: "乗っ取り",
        organizerName: "Hanako",
        candidates: [
          { start: "2026-04-21T11:00:00.000Z", end: "2026-04-21T11:30:00.000Z" },
        ],
      })
    expect(updated.status).toBe(403)
    expect(updated.body.error).toBe("Only the event creator can edit this event.")

    const fetched = await request(app).get(`/api/events/by-link/${created.body.event.linkId}`)
    expect(fetched.status).toBe(200)
    expect(fetched.body.event.title).toBe("元のMTG")
  })

  test("PUT /api/events/:id returns 403 for an event created without login", async () => {
    const verifyGoogleToken = mockGoogleUsers({
      "token-b": { sub: "google-b", email: "b@example.com" },
    })
    const app = createApp(createUserRepositoryMock(), verifyGoogleToken)

    const created = await request(app).post("/api/events").send({
      title: "オーナー無し",
      organizerName: "Kenta",
      candidates: [
        { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
      ],
    })
    expect(created.status).toBe(201)

    const loggedIn = request.agent(app)
    await loggedIn.post("/api/auth/verify").send({ accessToken: "token-b" })

    const updated = await loggedIn
      .put(`/api/events/${created.body.event.id}`)
      .send({
        title: "乗っ取り",
        organizerName: "Hanako",
        candidates: [
          { start: "2026-04-21T11:00:00.000Z", end: "2026-04-21T11:30:00.000Z" },
        ],
      })
    expect(updated.status).toBe(403)
    expect(updated.body.error).toBe("Only the event creator can edit this event.")
  })

  test("event create and by-link responses never expose an owner", async () => {
    const verifyGoogleToken = mockGoogleUsers({
      "token-a": { sub: "google-a", email: "a@example.com" },
    })
    const app = createApp(createUserRepositoryMock(), verifyGoogleToken)

    const agent = request.agent(app)
    await agent.post("/api/auth/verify").send({ accessToken: "token-a" })
    const created = await agent.post("/api/events").send({
      title: "初回打ち合わせ",
      organizerName: "Kenta",
      candidates: [
        { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
      ],
    })
    expect(created.status).toBe(201)
    expect(created.body.event.ownerUserId).toBeUndefined()
    expect(created.body.event.owner).toBeUndefined()

    const fetched = await request(app).get(`/api/events/by-link/${created.body.event.linkId}`)
    expect(fetched.status).toBe(200)
    expect(fetched.body.event.ownerUserId).toBeUndefined()
    expect(fetched.body.event.owner).toBeUndefined()
  })

  test("GET /api/events/by-link/:linkId returns event", async () => {
    const app = createApp(createUserRepositoryMock())
    const created = await request(app).post("/api/events").send({
      title: "初回打ち合わせ",
      organizerName: "Kenta",
      candidates: [
        { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
      ],
    })
    expect(created.status).toBe(201)

    const fetched = await request(app).get(`/api/events/by-link/${created.body.event.linkId}`)
    expect(fetched.status).toBe(200)
    expect(fetched.body.event.id).toBe(created.body.event.id)
    expect(fetched.body.event.linkId).toBe(created.body.event.linkId)
  })

  test("GET /api/events/by-link/:linkId returns 404 when event does not exist", async () => {
    const app = createApp(createUserRepositoryMock())
    const res = await request(app).get("/api/events/by-link/not-found-link")
    expect(res.status).toBe(404)
    expect(res.body.error).toBe("Event not found.")
  })

  test("POST /api/events/by-link/:linkId/responses creates response", async () => {
    const app = createApp(createUserRepositoryMock())
    const created = await request(app).post("/api/events").send({
      title: "初回打ち合わせ",
      organizerName: "Kenta",
      candidates: [
        { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
        { start: "2026-04-20T11:00:00.000Z", end: "2026-04-20T11:30:00.000Z" },
      ],
    })
    expect(created.status).toBe(201)

    const response = await request(app)
      .post(`/api/events/by-link/${created.body.event.linkId}/responses`)
      .send({
        responderName: "Hanako",
        comment: "午後なら参加できます",
        answers: created.body.event.candidates.map((candidate: { id: string }, idx: number) => ({
          candidateId: candidate.id,
          status: idx === 0 ? "maybe" : "ok",
        })),
      })

    expect(response.status).toBe(200)
    expect(response.body.response.responderName).toBe("Hanako")
    expect(response.body.response.answers).toHaveLength(2)
  })

  test("GET /api/events/by-link/:linkId/responses lists responses", async () => {
    const app = createApp(createUserRepositoryMock())
    const created = await request(app).post("/api/events").send({
      title: "初回打ち合わせ",
      organizerName: "Kenta",
      candidates: [
        { start: "2026-04-20T10:00:00.000Z", end: "2026-04-20T10:30:00.000Z" },
      ],
    })
    expect(created.status).toBe(201)

    await request(app)
      .post(`/api/events/by-link/${created.body.event.linkId}/responses`)
      .send({
        responderName: "Hanako",
        answers: [{ candidateId: created.body.event.candidates[0].id, status: "ok" }],
      })
      .expect(200)

    const listed = await request(app).get(`/api/events/by-link/${created.body.event.linkId}/responses`)
    expect(listed.status).toBe(200)
    expect(listed.body.responses).toHaveLength(1)
    expect(listed.body.responses[0].responderName).toBe("Hanako")
  })

  test("POST /api/dev/users creates user", async () => {
    const app = createApp(createUserRepositoryMock())
    const res = await request(app).post("/api/dev/users").send({
      googleId: "google-123",
      email: "test@example.com",
      name: "Taro",
    })

    expect(res.status).toBe(201)
    expect(res.body.user.googleId).toBe("google-123")
    expect(res.body.user.email).toBe("test@example.com")
    expect(res.body.user.name).toBe("Taro")
  })

  test("GET /api/dev/users/:id returns 404 when user does not exist", async () => {
    const app = createApp(createUserRepositoryMock())
    const res = await request(app).get(`/api/dev/users/${crypto.randomUUID()}`)
    expect(res.status).toBe(404)
    expect(res.body.error).toBe("User not found.")
  })

  test("GET /api/dev/users lists users", async () => {
    const app = createApp(createUserRepositoryMock())

    const created = await request(app).post("/api/dev/users").send({
      googleId: "google-1",
      email: "a@example.com",
      name: "A",
    })
    expect(created.status).toBe(201)

    const listRes = await request(app).get("/api/dev/users")
    expect(listRes.status).toBe(200)
    expect(listRes.body.users).toHaveLength(1)
    expect(listRes.body.users[0].googleId).toBe("google-1")
  })

  test("returns 404 on /api/dev in production mode", async () => {
    try {
      process.env.NODE_ENV = "production"
      process.env.DEV_API_ENABLED = "true"
      const app = createApp(createUserRepositoryMock())
      const res = await request(app).get("/api/dev/users")
      expect(res.status).toBe(404)
    } finally {
      process.env.NODE_ENV = "development"
      process.env.DEV_API_ENABLED = "true"
    }
  })

  test("returns 404 on /api/dev when DEV_API_ENABLED is false", async () => {
    process.env.NODE_ENV = "development"
    process.env.DEV_API_ENABLED = "false"
    const app = createApp(createUserRepositoryMock())
    const res = await request(app).get("/api/dev/users")
    expect(res.status).toBe(404)
  })

  test("POST /api/auth/verify creates session and returns user", async () => {
    const verifyGoogleToken = mockGoogleUserInfo({
      sub: "google-999",
      email: "auth@example.com",
      name: "Auth User",
    })
    const app = createApp(createUserRepositoryMock(), verifyGoogleToken)
    const res = await request(app)
      .post("/api/auth/verify")
      .send({ accessToken: "dummy-google-token" })
    expect(res.status).toBe(200)
    expect(res.body.user.googleId).toBe("google-999")
    expect(res.body.user.email).toBe("auth@example.com")
    expect(res.body.user.name).toBe("Auth User")
  })

  test("POST /api/auth/verify rejects userinfo without a valid sub", async () => {
    const verifyGoogleToken = mockGoogleUserInfo({ email: "no-sub@example.com" })
    const app = createApp(createUserRepositoryMock(), verifyGoogleToken)
    const res = await request(app)
      .post("/api/auth/verify")
      .send({ accessToken: "dummy-google-token" })
    expect(res.status).toBe(401)
  })

  test("POST /api/auth/verify rejects userinfo without a valid email", async () => {
    const verifyGoogleToken = mockGoogleUserInfo({ sub: "google-no-email" })
    const app = createApp(createUserRepositoryMock(), verifyGoogleToken)
    const res = await request(app)
      .post("/api/auth/verify")
      .send({ accessToken: "dummy-google-token" })
    expect(res.status).toBe(401)
  })

  test("POST /api/auth/verify rejects a token issued for another client", async () => {
    const verifyGoogleToken = mockGoogleUserInfo(
      { sub: "google-wrong-aud", email: "wrong-aud@example.com" },
      { aud: "another-client.apps.googleusercontent.com" }
    )
    const app = createApp(createUserRepositoryMock(), verifyGoogleToken)
    const res = await request(app)
      .post("/api/auth/verify")
      .send({ accessToken: "dummy-google-token" })
    expect(res.status).toBe(401)
  })

  test("POST /api/auth/verify rejects a token whose subject differs from userinfo", async () => {
    const verifyGoogleToken = mockGoogleUserInfo(
      { sub: "google-userinfo-sub", email: "mismatch@example.com" },
      { aud: TEST_GOOGLE_CLIENT_ID, sub: "google-token-sub" }
    )
    const app = createApp(createUserRepositoryMock(), verifyGoogleToken)
    const res = await request(app)
      .post("/api/auth/verify")
      .send({ accessToken: "dummy-google-token" })
    expect(res.status).toBe(401)
  })

  test("POST /api/auth/verify returns 500 when the user repository fails", async () => {
    const verifyGoogleToken = mockGoogleUserInfo({
      sub: "google-500",
      email: "fail@example.com",
    })
    const failingRepository = {
      ...createUserRepositoryMock(),
      findOneBy: async () => {
        throw new Error("db down")
      },
    }
    const app = createApp(failingRepository, verifyGoogleToken)
    const res = await request(app)
      .post("/api/auth/verify")
      .send({ accessToken: "dummy-google-token" })
    expect(res.status).toBe(500)
    expect(res.body.error).toBe("Internal server error.")
  })

  test("POST /api/auth/verify uses a timeout when fetching userinfo", async () => {
    let receivedSignal: AbortSignal | undefined
    globalThis.fetch = mock((_input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      receivedSignal = init?.signal ?? undefined
      return Promise.resolve(
        new Response(JSON.stringify({ sub: "google-timeout", email: "timeout@example.com" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      )
    }) as unknown as typeof fetch
    const app = createApp(createUserRepositoryMock(), async () => ({
      aud: TEST_GOOGLE_CLIENT_ID,
      sub: "google-timeout",
      email: "timeout@example.com",
    }))
    const res = await request(app)
      .post("/api/auth/verify")
      .send({ accessToken: "dummy-google-token" })
    expect(res.status).toBe(200)
    expect(receivedSignal).toBeInstanceOf(AbortSignal)
  })

  test("GET /api/auth/me returns user when session exists", async () => {
    const verifyGoogleToken = mockGoogleUserInfo({ sub: "google-998", email: "me@example.com" })
    const app = createApp(createUserRepositoryMock(), verifyGoogleToken)
    const agent = request.agent(app)
    await agent.post("/api/auth/verify").send({ accessToken: "dummy" })
    const me = await agent.get("/api/auth/me")
    expect(me.status).toBe(200)
    expect(me.body.user.email).toBe("me@example.com")
  })

  test("GET /api/auth/me returns 401 when no session", async () => {
    const app = createApp(createUserRepositoryMock())
    const res = await request(app).get("/api/auth/me")
    expect(res.status).toBe(401)
  })

  test("POST /api/auth/logout destroys session", async () => {
    const verifyGoogleToken = mockGoogleUserInfo({ sub: "google-997", email: "logout@example.com" })
    const app = createApp(createUserRepositoryMock(), verifyGoogleToken)
    const agent = request.agent(app)
    await agent.post("/api/auth/verify").send({ accessToken: "dummy" })
    const logout = await agent.post("/api/auth/logout")
    expect(logout.status).toBe(200)
    const me = await agent.get("/api/auth/me")
    expect(me.status).toBe(401)
  })
})
