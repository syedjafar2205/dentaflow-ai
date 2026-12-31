import { Queue } from "bullmq";
import { createRedisClient } from "@/lib/redis";

export const QUEUE_NAME = "dentaflow-scheduler";

export type SchedulerJobData =
  | {
      kind: "EXPIRE_HOLD";
      clinicId: string;
      appointmentId: string;
      correlationId?: string;
    }
  | {
      kind: "REMINDER_24H";
      clinicId: string;
      appointmentId: string;
      correlationId?: string;
    }
  | {
      kind: "RECALL_6M";
      clinicId: string;
      appointmentId: string;
      patientId: string;
      correlationId?: string;
    };

let schedulerQueue: Queue<SchedulerJobData> | null = null;

export function getSchedulerQueue(): Queue<SchedulerJobData> {
  if (!schedulerQueue) {
    schedulerQueue = new Queue<SchedulerJobData>(QUEUE_NAME, {
      connection: createRedisClient(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 5000 },
        removeOnComplete: { age: 86400 * 7 },
        removeOnFail: { age: 86400 * 30 },
      },
    });
  }
  return schedulerQueue;
}

export async function scheduleHoldExpiryJob(params: {
  clinicId: string;
  appointmentId: string;
  delayMs?: number;
  correlationId?: string;
}) {
  const queue = getSchedulerQueue();
  const delay = params.delayMs ?? 10 * 60 * 1000;
  return queue.add(
    "EXPIRE_HOLD",
    {
      kind: "EXPIRE_HOLD",
      clinicId: params.clinicId,
      appointmentId: params.appointmentId,
      correlationId: params.correlationId,
    },
    {
      jobId: `hold-expiry:${params.clinicId}:${params.appointmentId}`,
      delay,
    }
  );
}

export async function schedule24hReminderJob(params: {
  clinicId: string;
  appointmentId: string;
  slotStart: Date;
  correlationId?: string;
}) {
  const queue = getSchedulerQueue();
  const sendAt = params.slotStart.getTime() - 24 * 60 * 60 * 1000;
  const delay = Math.max(0, sendAt - Date.now());
  return queue.add(
    "REMINDER_24H",
    {
      kind: "REMINDER_24H",
      clinicId: params.clinicId,
      appointmentId: params.appointmentId,
      correlationId: params.correlationId,
    },
    {
      jobId: `reminder-24h:${params.clinicId}:${params.appointmentId}`,
      delay,
    }
  );
}

export async function schedule6MonthRecallJob(params: {
  clinicId: string;
  appointmentId: string;
  patientId: string;
  intervalDays?: number;
  correlationId?: string;
}) {
  const queue = getSchedulerQueue();
  const days = params.intervalDays ?? 180;
  const delay = days * 24 * 60 * 60 * 1000;
  return queue.add(
    "RECALL_6M",
    {
      kind: "RECALL_6M",
      clinicId: params.clinicId,
      appointmentId: params.appointmentId,
      patientId: params.patientId,
      correlationId: params.correlationId,
    },
    {
      jobId: `recall-6m:${params.clinicId}:${params.appointmentId}`,
      delay,
    }
  );
}
