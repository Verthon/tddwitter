import { sessionConfig } from "../config/sessionConfig.js";
import type { Session } from "../repository/sessionRepository.js";

const secondsBetween = (from: Date, to: number) => (to - from.getTime()) / 1000;

export const isSessionLive = (session: Session, now: number): boolean =>
  secondsBetween(session.lastUsedAt, now) < sessionConfig.idleTimeoutSeconds &&
  secondsBetween(session.createdAt, now) < sessionConfig.maxAgeSeconds;

export const isUseDueForRecording = (session: Session, now: number): boolean =>
  secondsBetween(session.lastUsedAt, now) >= sessionConfig.recordUseAfterSeconds;
