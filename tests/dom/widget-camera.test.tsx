import { setState } from "@glasshome/sync-layer/guest";
import { render } from "@solidjs/testing-library";
import { type ComponentProps } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, describe, expect, expectTypeOf, it } from "vitest";
import { useEntity } from "../../src/data";
import { Widget } from "../../src/framework/core/Widget";
import { type CameraSource, CameraSourceContext } from "../../src/media/camera-source";
import type { CameraProps } from "../../src/media/camera-stream";

const DOOR = "camera.door";
const NOW = "2026-12-07T00:00:00.000Z";

function seed(attributes: Record<string, unknown>) {
  setState((s) => {
    s.entities[DOOR] = {
      entity_id: DOOR,
      state: "idle",
      attributes,
      last_changed: NOW,
      last_updated: NOW,
      context: { id: "c", parent_id: null, user_id: null },
    };
  });
  flush();
}

afterEach(() => {
  setState((s) => {
    delete s.entities[DOOR];
  });
  flush();
});

function shown(src?: string) {
  const view = render(() => {
    const door = useEntity<"camera">(() => DOOR);
    return <Widget.Camera entity={door()} via="image" src={src} />;
  });
  const img = view.container.querySelector("img");
  const video = view.container.querySelector("video");
  return { src: img?.getAttribute("src") ?? undefined, muted: video?.muted };
}

describe("Widget.Camera", () => {
  it("is a Widget part whose props are CameraProps, and names its transport via", () => {
    expectTypeOf<typeof Widget>().toHaveProperty("Camera");
    expectTypeOf<ComponentProps<typeof Widget.Camera>>().toEqualTypeOf<CameraProps>();
    expectTypeOf<keyof CameraProps>().toEqualTypeOf<
      | "entity"
      | "via"
      | "src"
      | "session"
      | "muted"
      | "poster"
      | "fit"
      | "fullscreen"
      | "sound"
      | "class"
      | "onLive"
      | "onAudio"
      | "onError"
      | "onStale"
      | "onStage"
      | "onMutedChange"
    >();
    const door = () => undefined;
    // @ts-expect-error the transport prop is via
    expect(() => <Widget.Camera entity={door()} kind="hls" />).toBeTypeOf("function");
  });

  it("an image draws the camera's picture, muted by default", () => {
    seed({ entity_picture: "/snap.jpg" });
    const { src, muted } = shown();
    expect(src).toMatch(/\/snap\.jpg$/);
    expect(muted).toBe(true);
  });

  it("an image draws the MJPEG stream before the snapshot, and src before both", () => {
    seed({ access_token: "t" });
    expect(shown().src).toBe("/api/camera_proxy_stream/camera.door?token=t");
    expect(shown("/mine.jpg").src).toBe("/mine.jpg");
  });

  it("asks the camera source nothing until the camera is in the home", async () => {
    const asked: string[] = [];
    const source: CameraSource = {
      stream: (entityId) => {
        asked.push(entityId);
        return Promise.resolve(null);
      },
      webrtc: (entityId) => {
        asked.push(entityId);
        throw new Error("unused");
      },
    };
    const view = render(() => {
      const door = useEntity<"camera">(() => DOOR);
      return (
        <CameraSourceContext value={source}>
          <Widget.Camera entity={door()} via="hls" />
        </CameraSourceContext>
      );
    });
    expect(view.container.querySelector("video")).not.toBeNull();
    expect(asked).toEqual([]);
    seed({});
    await expect.poll(() => asked).toEqual([DOOR]);
  });

  it("with no via, a camera that offers no live transport shows its MJPEG stream", () => {
    seed({ access_token: "t" });
    const asked: string[] = [];
    const view = render(() => {
      const door = useEntity<"camera">(() => DOOR);
      return (
        <CameraSourceContext value={recording(asked)}>
          <Widget.Camera entity={door()} />
        </CameraSourceContext>
      );
    });
    expect(view.container.querySelector("img")?.getAttribute("src")).toBe(
      "/api/camera_proxy_stream/camera.door?token=t",
    );
    expect(asked).toEqual([]);
  });

  it("with no via, a camera that offers WebRTC starts WebRTC", () => {
    seed({ access_token: "t", frontend_stream_type: "web_rtc" });
    const asked: string[] = [];
    const view = render(() => {
      const door = useEntity<"camera">(() => DOOR);
      return (
        <CameraSourceContext value={recording(asked)}>
          <Widget.Camera entity={door()} />
        </CameraSourceContext>
      );
    });
    expect(asked).toEqual([`webrtc ${DOOR}`]);
    expect(view.container.querySelector("img")).toBeNull();
  });

  it("an update to the camera entity keeps its image element when via is omitted", () => {
    seed({ access_token: "t1" });
    const view = render(() => {
      const door = useEntity<"camera">(() => DOOR);
      return <Widget.Camera entity={door()} />;
    });
    const before = view.container.querySelector("img");
    expect(before?.getAttribute("src")).toContain("t1");
    seed({ access_token: "t2" });
    expect(before?.getAttribute("src")).toContain("t2");
    expect(view.container.querySelector("img")).toBe(before);
  });

  it("an update to the camera entity keeps its WebRTC session open", () => {
    seed({ access_token: "t1", frontend_stream_type: "web_rtc" });
    const asked: string[] = [];
    render(() => {
      const door = useEntity<"camera">(() => DOOR);
      return (
        <CameraSourceContext value={recording(asked)}>
          <Widget.Camera entity={door()} />
        </CameraSourceContext>
      );
    });
    seed({ access_token: "t2", frontend_stream_type: "web_rtc" });
    expect(asked).toEqual([`webrtc ${DOOR}`]);
  });
});

function recording(asked: string[]): CameraSource {
  return {
    stream: (entityId) => {
      asked.push(`hls ${entityId}`);
      return Promise.resolve(null);
    },
    webrtc: (entityId) => {
      asked.push(`webrtc ${entityId}`);
      throw new Error("unused");
    },
  };
}
