/**
 * Real-time WebSocket events carry the same kinds of messy field values as the REST
 * payloads (status casing, mixed timestamp formats, nullable assignee), so we reuse
 * the exact same field-level rules from normalize.ts instead of duplicating them.
 */
import { normalizeAssignee, normalizeStatus, normalizeUpdatedAt } from "./normalize";

export const normalizeStatusEvent = normalizeStatus;
export const normalizeAssigneeEvent = normalizeAssignee;
export const normalizeTimestampEvent = normalizeUpdatedAt;
