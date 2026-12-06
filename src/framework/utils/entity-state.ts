/**
 * Entity State Utilities
 *
 * Common entity state calculations that widgets repeatedly implement.
 * These utilities provide domain-agnostic state checking and counting.
 *
 * For aggregation of multiple entities, see entity-aggregation.ts utilities
 * (calculateLightGroup, calculateSensorGroup).
 */

import { rawEntityView } from "@glasshome/sync-layer/guest";
import type { EntityView } from "../types";

/**
 * Check if entity is active (on, open, locked, etc.)
 * Domain-aware state checking
 *
 * @example
 * ```typescript
 * const isActive = isEntityActive(entity);
 * const statusColor = isActive ? "green" : "gray";
 * ```
 */
export function isEntityActive(entity: EntityView | null | undefined): boolean {
  return entity?.on ?? false;
}

/**
 * Get entity attribute with type safety
 *
 * @example
 * ```typescript
 * const brightness = getEntityAttribute<number>(entity, "brightness", 0);
 * const temperature = getEntityAttribute<number>(entity, "current_temperature");
 * ```
 */
export function getEntityAttribute<T = unknown>(
  entity: EntityView | null | undefined,
  attributeName: string,
  fallback?: T,
): T | undefined {
  const attributes = entity ? rawEntityView(entity)?.attributes : undefined;
  if (!attributes) return fallback;
  return (attributes[attributeName] as T) ?? fallback;
}

/**
 * Count active entities (on, open, etc.)
 *
 * @example
 * ```typescript
 * const activeCount = countActiveEntities(entities);
 * return <Widget.Status>{activeCount} active</Widget.Status>;
 * ```
 */
export function countActiveEntities(entities: EntityView[]): number {
  return entities.filter(isEntityActive).length;
}
