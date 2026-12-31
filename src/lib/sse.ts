import { EventEmitter } from "node:events";

export type RealtimeEventType =
  | "appointment.created"
  | "appointment.updated"
  | "message.created"
  | "handoff.requested"
  | "conversation.updated";

export interface RealtimeEvent {
  type: RealtimeEventType;
  clinicId: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

const globalForBroker = globalThis as unknown as {
  __dentaflowSseBroker?: EventEmitter;
};

const broker = globalForBroker.__dentaflowSseBroker ?? new EventEmitter();
broker.setMaxListeners(200);
globalForBroker.__dentaflowSseBroker = broker;

/**
 * Multi-tenant SSE room broker. Events are strictly partitioned by `clinic:<clinicId>`.
 */
export function emitClinicEvent(
  clinicId: string,
  type: RealtimeEventType,
  payload: Record<string, unknown>
): void {
  const event: RealtimeEvent = {
    type,
    clinicId,
    payload,
    timestamp: new Date().toISOString(),
  };
  broker.emit(`clinic:${clinicId}`, event);
}

export function subscribeClinicEvents(
  clinicId: string,
  handler: (event: RealtimeEvent) => void
): () => void {
  const channel = `clinic:${clinicId}`;
  broker.on(channel, handler);
  return () => {
    broker.off(channel, handler);
  };
}
