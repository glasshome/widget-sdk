import { Button, Icon } from "@glasshome/ui/solid";
import { createEffect, createMemo, createSignal, onCleanup, onSettled, Show } from "solid-js";
import { type JSX } from "@solidjs/web";
import type { EntityView } from "../framework/types";
import { sdkI18n } from "../framework/i18n/sdk-text";
import { useCameraSource } from "./camera-source";
import { startHls } from "./drivers/hls";
import { reasonOf, type StreamCallbacks, type StreamDriver } from "./drivers/types";
import { startWebRtc } from "./drivers/webrtc";

export interface CameraStreamProps {
  entityId: string | undefined;
  /** `image` shows `src`, an MJPEG stream or a snapshot, in the same box and full screen. */
  kind: "webrtc" | "hls" | "image";
  /** The picture an `image` stream shows; a new value replaces it in place. */
  src?: string;
  /** A new value restarts the stream in place, so full screen stays. */
  session?: number;
  muted: boolean;
  poster?: string;
  /** How the video fills the stream's box; `cover` by default. */
  fit?: "cover" | "contain";
  /** Shows a full screen control, which fills the screen with the stream from the homeowner's press. */
  fullscreen?: boolean;
  /** Shows a sound control in full screen, which reports through `onMutedChange`. */
  sound?: boolean;
  class?: string;
  onLive?: () => void;
  onAudio?: (has: boolean) => void;
  onError?: (reason: string) => void;
  onStale?: (reason: string) => void;
  /** Where a stream that has not played yet stands, each time that changes. */
  onStage?: (stage: string) => void;
  onMutedChange?: (muted: boolean) => void;
}

export interface CameraProps extends Omit<CameraStreamProps, "entityId" | "kind" | "muted"> {
  entity: EntityView<"camera"> | undefined;
  /** The transport; by default the live one the camera offers, else `image`. `image` shows `src`, else the camera's MJPEG stream, else its snapshot. */
  via?: "webrtc" | "hls" | "image";
  /** `true` by default. */
  muted?: boolean;
}

/** A camera's live picture; a stream starts once the camera is in the home. */
export function Camera(props: CameraProps): JSX.Element {
  return (
    <CameraStream
      entityId={props.entity?.id}
      kind={props.via ?? props.entity?.stream?.live ?? "image"}
      src={props.src ?? props.entity?.stream?.mjpeg ?? props.entity?.stream?.snapshot}
      session={props.session}
      muted={props.muted ?? true}
      poster={props.poster}
      fit={props.fit}
      fullscreen={props.fullscreen}
      sound={props.sound}
      class={props.class}
      onLive={props.onLive}
      onAudio={props.onAudio}
      onError={props.onError}
      onStale={props.onStale}
      onStage={props.onStage}
      onMutedChange={props.onMutedChange}
    />
  );
}

const FILL: JSX.CSSProperties = { position: "absolute", inset: "0", width: "100%", height: "100%" };
/** A dark see-through fill, set inline: a control on no surface otherwise takes the solid card floor. */
const ON_PICTURE: JSX.CSSProperties = { "--glass-base": "oklch(0.15 0 0 / 0.55)", color: "white" };

/** A camera's live picture, over WebRTC, HLS or an image, from the camera source the host provides. */
export function CameraStream(props: CameraStreamProps): JSX.Element {
  const source = useCameraSource();
  let stage!: HTMLDivElement;
  let video!: HTMLVideoElement;
  const [full, setFull] = createSignal(false);
  const canFullscreen = typeof document !== "undefined" && document.fullscreenEnabled;
  const image = () => props.kind === "image";
  const cameraId = createMemo(() => props.entityId);
  const transport = createMemo(() => props.kind);

  createEffect(
    () => [cameraId(), transport(), props.session] as const,
    ([entityId, kind]) => {
      if (kind === "image" || !entityId) return;
      let current = true;
      let driver: StreamDriver | undefined;
      const cb: StreamCallbacks = {
        onLive: () => current && props.onLive?.(),
        onAudio: (has) => current && props.onAudio?.(has),
        onError: (reason) => current && props.onError?.(reason),
        onStale: (reason) => current && props.onStale?.(reason),
        onStage: (at) => current && props.onStage?.(at),
      };
      if (kind === "webrtc") {
        try {
          driver = startWebRtc(video, source.webrtc(entityId), cb);
        } catch (err) {
          cb.onError(`webrtc: ${reasonOf(err)}`);
        }
      } else {
        cb.onStage("hls stream request");
        Promise.resolve()
          .then(() => source.stream(entityId, "hls"))
          .then((url) => {
            if (!current) return;
            if (!url) return cb.onError("home assistant returned no hls url");
            cb.onStage("hls playlist");
            driver = startHls(video, url, cb);
          })
          .catch((err: unknown) => cb.onError(`hls stream request: ${reasonOf(err)}`));
      }
      return () => {
        current = false;
        driver?.stop();
        video.removeAttribute("src");
        // Removing src alone keeps a native HLS stream playing.
        video.load();
      };
    },
  );

  onSettled(() => {
    // document.fullscreenElement names the shadow host when the stage sits in a shadow root.
    const isFull = () => (stage.getRootNode() as Document | ShadowRoot).fullscreenElement === stage;
    const sync = () => setFull(isFull());
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      if (isFull()) void document.exitFullscreen();
    };
  });

  const toggle = () => {
    if (full()) void document.exitFullscreen();
    else void stage.requestFullscreen();
  };

  return (
    <div
      ref={stage}
      class={props.class}
      style={{ position: "relative", overflow: "hidden", background: full() ? "black" : undefined }}
    >
      <video
        ref={video}
        autoplay
        playsinline
        muted={props.muted}
        poster={image() ? undefined : props.poster}
        style={{
          ...FILL,
          "object-fit": props.fit ?? "cover",
          display: image() ? "none" : undefined,
        }}
      />
      <Show when={image() ? `session:${props.session ?? ""}` : undefined} keyed>
        {(_session) => {
          let current = true;
          let picture!: HTMLImageElement;
          onCleanup(() => {
            current = false;
            // A detached MJPEG image keeps its stream open until its src goes.
            picture.removeAttribute("src");
          });
          return (
            <img
              ref={picture}
              src={props.src}
              alt=""
              onLoad={() => current && props.onLive?.()}
              onError={() => current && props.onError?.("image error")}
              style={{ ...FILL, "object-fit": full() ? "contain" : (props.fit ?? "cover") }}
            />
          );
        }}
      </Show>
      <Show when={props.fullscreen && canFullscreen}>
        <PictureControls
          full={full()}
          toggle={toggle}
          sound={props.sound}
          muted={props.muted}
          onMutedChange={props.onMutedChange}
        />
      </Show>
    </div>
  );
}

function PictureControls(
  props: Pick<CameraStreamProps, "sound" | "muted" | "onMutedChange"> & {
    full: boolean;
    toggle: () => void;
  },
): JSX.Element {
  const { text } = sdkI18n();
  return (
    <div
      style={{
        position: "absolute",
        left: "0.75rem",
        bottom: "0.75rem",
        display: "flex",
        gap: "0.5rem",
      }}
    >
      <Button
        variant="outline"
        size="icon"
        style={ON_PICTURE}
        aria-label={text(props.full ? "sdk.camera.exit-full-screen" : "sdk.camera.full-screen")}
        onClick={props.toggle}
      >
        <Icon icon={props.full ? "mdi:fullscreen-exit" : "mdi:fullscreen"} width={18} />
      </Button>
      <Show when={props.full && props.sound}>
        <Button
          variant={props.muted ? "outline" : "default"}
          size="icon"
          style={props.muted ? ON_PICTURE : undefined}
          aria-label={text(props.muted ? "sdk.camera.sound-on" : "sdk.camera.sound-off")}
          onClick={() => props.onMutedChange?.(!props.muted)}
        >
          <Icon icon={props.muted ? "mdi:volume-off" : "mdi:volume-high"} width={18} />
        </Button>
      </Show>
    </div>
  );
}
