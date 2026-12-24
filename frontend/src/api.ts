import type { CreateScheduleResponseInput, ScheduleEvent, ScheduleResponse } from "../../shared/src";

export type CreateEventRequest = {
  title: string;
  organizerName: string;
  candidates: { start: string; end: string }[];
  description?: string;
  responseDeadline?: string;
};

export type CreateEventResponse = {
  event: ScheduleEvent;
};

export type GetEventResponse = {
  event: ScheduleEvent;
};

export type CreateEventResponsePayload = {
  response: ScheduleResponse;
};

export type ListEventResponsesPayload = {
  responses: ScheduleResponse[];
};

export class EventNotFoundError extends Error {
  constructor(message = "Event not found.") {
    super(message);
    this.name = "EventNotFoundError";
  }
}

export type DevUser = {
  id: string;
  googleId: string;
  email: string;
  name: string | null;
};

export const createEvent = async (
  payload: CreateEventRequest,
): Promise<CreateEventResponse> => {
  const response = await fetch("/api/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? "Failed to create event.");
  }

  return (await response.json()) as CreateEventResponse;
};

export const getEventByLinkId = async (linkId: string): Promise<GetEventResponse> => {
  const response = await fetch(`/api/events/by-link/${encodeURIComponent(linkId)}`);
  if (!response.ok) {
    if (response.status === 404) {
      throw new EventNotFoundError();
    }
    throw new Error(await parseApiError(response));
  }
  return (await response.json()) as GetEventResponse;
};

export const createEventResponseByLinkId = async (
  linkId: string,
  payload: CreateScheduleResponseInput,
): Promise<CreateEventResponsePayload> => {
  const response = await fetch(`/api/events/by-link/${encodeURIComponent(linkId)}/responses`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    if (response.status === 404) {
      throw new EventNotFoundError();
    }
    throw new Error(await parseApiError(response));
  }
  return (await response.json()) as CreateEventResponsePayload;
};

export const listEventResponsesByLinkId = async (linkId: string): Promise<ListEventResponsesPayload> => {
  const response = await fetch(`/api/events/by-link/${encodeURIComponent(linkId)}/responses`);
  if (!response.ok) {
    if (response.status === 404) {
      throw new EventNotFoundError();
    }
    throw new Error(await parseApiError(response));
  }
  return (await response.json()) as ListEventResponsesPayload;
};

const parseApiError = async (response: Response): Promise<string> => {
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  return body.error ?? "Request failed.";
};

export const listDevUsers = async (): Promise<{ users: DevUser[] }> => {
  const response = await fetch("/api/dev/users");
  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
  return (await response.json()) as { users: DevUser[] };
};

export const createDevUser = async (payload: {
  googleId: string;
  email: string;
  name?: string;
}): Promise<{ user: DevUser }> => {
  const response = await fetch("/api/dev/users", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
  return (await response.json()) as { user: DevUser };
};

export const updateDevUser = async (
  id: string,
  payload: { email?: string; name?: string | null },
): Promise<{ user: DevUser }> => {
  const response = await fetch(`/api/dev/users/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
  return (await response.json()) as { user: DevUser };
};

export const deleteDevUser = async (id: string): Promise<void> => {
  const response = await fetch(`/api/dev/users/${id}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
};

export type AuthUser = {
  id: string;
  googleId: string;
  email: string;
  name: string | null;
};

export const verifyAuth = async (accessToken: string): Promise<{ user: AuthUser }> => {
  const response = await fetch("/api/auth/verify", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ accessToken }),
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
  return (await response.json()) as { user: AuthUser };
};

export const logoutAuth = async (): Promise<void> => {
  const response = await fetch("/api/auth/logout", {
    method: "POST",
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
};

export const getMe = async (): Promise<{ user: AuthUser } | null> => {
  const response = await fetch("/api/auth/me", {
    credentials: "include",
  });
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }
  return (await response.json()) as { user: AuthUser };
};
