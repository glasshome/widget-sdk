import type { ServiceCallFailureKind } from "@glasshome/widget-contract";

export type ServiceCallError<K extends ServiceCallFailureKind = ServiceCallFailureKind> = Error & {
  kind: K;
};

export function serviceCallError<K extends ServiceCallFailureKind>(
  kind: K,
  cause?: unknown,
): ServiceCallError<K> {
  const error = Object.assign(new Error(kind, { cause }), { kind });
  error.name = "ServiceCallError";
  return error;
}
