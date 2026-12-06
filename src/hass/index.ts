import { domainEntities, domainEntity } from "../framework/config";

export { type Hass, type HassView, type ServiceCallFailureKind, useHass } from "./use-hass";

/** Config fields that name entities of any Home Assistant domain, a kind or not. */
export const hassField = Object.freeze({ entity: domainEntity, entities: domainEntities });
