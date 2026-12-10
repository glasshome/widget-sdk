import { expectTypeOf, test } from "bun:test";
import type { Formatters } from "../i18n/format";

declare const formatNumber: Formatters["formatNumber"];
declare const formatDate: Formatters["formatDate"];
import type { ServiceCallFn } from "./use-widget-context";

type HostCall = (
  domain: string,
  service: string,
  serviceData?: Record<string, unknown>,
  target?: Record<string, unknown>,
  options?: { returnResponse?: boolean },
) => Promise<unknown>;

test("service data refuses formatted text at any depth", () => {
  const typesOnly = (service: { callService: ServiceCallFn }, d: Date) => {
    // @ts-expect-error formatted text is display, never data
    void service.callService("climate", "set_temperature", { temperature: formatNumber(21.5) });
    void service.callService("climate", "set_temperature", {
      // @ts-expect-error a nested formatted value is refused too
      data: { temperature: formatNumber(21.5) },
    });
    // @ts-expect-error a formatted value inside an array is refused
    void service.callService("notify", "send", { list: [formatDate(d)] });
  };
  expectTypeOf(typesOnly).toBeFunction();
});

test("plain numbers and translated words stay valid data", () => {
  const typesOnly = (service: { callService: ServiceCallFn }) => {
    void service.callService("climate", "set_temperature", { temperature: 21.5 });
    void service.callService("notify", "send", { message: "x" });
  };
  expectTypeOf(typesOnly).toBeFunction();
});

test("the host's implementation still satisfies the type", () => {
  expectTypeOf<HostCall>().toExtend<ServiceCallFn>();
});
