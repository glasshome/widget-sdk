# Changelog

All notable changes to `@glasshome/widget-sdk` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.36.1](https://github.com/glasshome/widget-sdk/compare/v1.36.0...v1.36.1) (2026-12-01)


### Bug Fixes

* the published export history files 1.36.0's exports under 1.36.0 ([029fa89](https://github.com/glasshome/widget-sdk/commit/029fa8953f1002172a34d336058f6c2f5c6890dd))
* the published export history files 1.36.0's exports under 1.36.0, so a widget that imports useTranslation floors at ^1.36.0 ([c3b22d2](https://github.com/glasshome/widget-sdk/commit/c3b22d23ee1e94c4196da5cd7497f44abb32623f))

## [1.36.0](https://github.com/glasshome/widget-sdk/compare/v1.35.1...v1.36.0) (2026-12-01)


### Features

* widgets speak the member's language ([7e09f2f](https://github.com/glasshome/widget-sdk/commit/7e09f2fc64ef5ce1458f6601c83f94fb9d45ee89))


### Bug Fixes

* **deps:** pin ui 1.47.0, whose LocaleProvider takes a catalog in hand ([aca81b7](https://github.com/glasshome/widget-sdk/commit/aca81b7a9e8c9105700206581752418c483bca70))

## [1.35.1](https://github.com/glasshome/widget-sdk/compare/v1.35.0...v1.35.1) (2026-11-29)


### Bug Fixes

* **guide:** a slide steps with a plain scroll wheel notch ([5aaa277](https://github.com/glasshome/widget-sdk/commit/5aaa27704745cc9fc3e62d5eac0442c49e7e9b27))
* **guide:** a slide steps with a plain scroll wheel notch ([0d16c0f](https://github.com/glasshome/widget-sdk/commit/0d16c0f0687aea6748650faf308c99f7be929ced))

## [1.35.0](https://github.com/glasshome/widget-sdk/compare/v1.34.2...v1.35.0) (2026-11-29)


### Features

* **gestures:** a slide answers the scroll wheel ([5b575f1](https://github.com/glasshome/widget-sdk/commit/5b575f1ef8727b8d8894d880940cc638049fea32))
* **gestures:** a slide answers the scroll wheel, one notch at a time ([67e680b](https://github.com/glasshome/widget-sdk/commit/67e680b998ca24f584b107fb0cb637d5e9f8de91))

## [1.34.2](https://github.com/glasshome/widget-sdk/compare/v1.34.1...v1.34.2) (2026-11-27)


### Bug Fixes

* **vite:** release the vite plugin split into modules ([338b0a9](https://github.com/glasshome/widget-sdk/commit/338b0a9cb2a907e5f099c3786f4401b8c306dad1))
* **vite:** release the vite plugin split into modules ([c49582d](https://github.com/glasshome/widget-sdk/commit/c49582d642090f1339b00ec06588b8e0663b8ecb))

## [1.34.1](https://github.com/glasshome/widget-sdk/compare/v1.34.0...v1.34.1) (2026-11-24)


### Bug Fixes

* **deps:** pin @glasshome/widget-contract 0.9.0 ([c9eb63a](https://github.com/glasshome/widget-sdk/commit/c9eb63a04ef3d0e5a468aa79aef5b1de6a6d48f3))
* **deps:** pin @glasshome/widget-contract 0.9.0 ([e9071a9](https://github.com/glasshome/widget-sdk/commit/e9071a96ee08cf23e5bf341b8ac9938341a12ad1))

## [1.34.0](https://github.com/glasshome/widget-sdk/compare/v1.33.1...v1.34.0) (2026-11-24)


### Features

* widget root, gestures and panel rows declare their claims ([dc69114](https://github.com/glasshome/widget-sdk/commit/dc691147dc2ede1a9cc6978a8209c2baaacb1416))
* widget root, gestures and panel rows declare their claims ([15c3d3b](https://github.com/glasshome/widget-sdk/commit/15c3d3b99c4f005b18a36eee943b45bdbf4b3b59))


### Bug Fixes

* **test:** browser suites allow the gate results directory, so failure screenshots save ([3816c80](https://github.com/glasshome/widget-sdk/commit/3816c80b13c139b7b80903d94abcb9d3fbf016c8))
* **test:** failure attachments go to the gate results directory, never the package ([cd6e9c9](https://github.com/glasshome/widget-sdk/commit/cd6e9c98e14720e4dedd2e3befacdb4c6383eb8f))

## [1.33.1](https://github.com/glasshome/widget-sdk/compare/v1.33.0...v1.33.1) (2026-11-21)


### Bug Fixes

* **anatomy:** keep WidgetChoice buttons across option changes ([3db71b4](https://github.com/glasshome/widget-sdk/commit/3db71b44fa67ac796d159dd3509750629b816abf))
* **anatomy:** keep WidgetChoice buttons across option changes ([5517098](https://github.com/glasshome/widget-sdk/commit/5517098a718af8dd3aedd9f1aed1e3f9d09a7400))

## [1.33.0](https://github.com/glasshome/widget-sdk/compare/v1.32.4...v1.33.0) (2026-11-19)


### Features

* **dialogs:** a held tile's sheet stays warm for its next open ([df587f4](https://github.com/glasshome/widget-sdk/commit/df587f4270e383f7f1f2b71ae7b3872d82f8a4be))
* **dialogs:** a held tile's sheet stays warm for its next open ([df81559](https://github.com/glasshome/widget-sdk/commit/df81559c12316bb94b646fea42b5e1d50113195a))
* **dialogs:** a warm set remembers the last three sheets a widget opened ([2f2454c](https://github.com/glasshome/widget-sdk/commit/2f2454c3979061a6571c27d1156008947649297e))
* **dialogs:** a warm set remembers the last three sheets a widget opened ([9c6c200](https://github.com/glasshome/widget-sdk/commit/9c6c200cca0ea637f87d5267e9d4a3f86077a767))


### Bug Fixes

* **deps:** widget-contract 0.8.0, whose deriveFloor requires the releases it covers ([75bf435](https://github.com/glasshome/widget-sdk/commit/75bf43530b76f4a0086fdc7d10f11a5217258bcf))
* **dialogs:** useWidgetDialog drops its context from the warm set when it unmounts ([e6cdf41](https://github.com/glasshome/widget-sdk/commit/e6cdf41d020db1304004bbbfc9941846003cc6b9))
* **export-history:** the build completes the history from every released version ([68f4c30](https://github.com/glasshome/widget-sdk/commit/68f4c30df04e32c686be23606a31a6b569ea6759))
* **export-history:** the build writes dist only; a release PR step and a registry check keep the committed file complete ([6485a7c](https://github.com/glasshome/widget-sdk/commit/6485a7cf25116ef455a903f7f4fa9394ec129da4))
* **export-history:** the committed history is complete, and the release PR keeps it so ([d58c82a](https://github.com/glasshome/widget-sdk/commit/d58c82a41ae2d083cfc4ab8ca8e67d8f44fa0b78))
* **gestures:** a hold's origin and a slide's size read no layout ([48021b6](https://github.com/glasshome/widget-sdk/commit/48021b60961cb1fe6d9f0862bf37e5be2ae3a943))
* **gestures:** a hold's origin and a slide's size read no layout ([8c490ac](https://github.com/glasshome/widget-sdk/commit/8c490acd6b0e23e7ba4a7220695fb4f80a3b8acd))
* **panel:** only a row that slides keeps a sideways finger ([81573e9](https://github.com/glasshome/widget-sdk/commit/81573e91657ad90ffa027e5d0709531e71e9d754))


### Performance Improvements

* **vite:** widgets whose hosts all style ui build without ui's CSS ([c0674ae](https://github.com/glasshome/widget-sdk/commit/c0674aec3f423c0527ea2580b86376837bdbcefa))
* **vite:** widgets whose hosts all style ui build without ui's CSS ([4a396b4](https://github.com/glasshome/widget-sdk/commit/4a396b47844ef33d8884f1917bcb0cab34a439df))

## [1.32.4](https://github.com/glasshome/widget-sdk/compare/v1.32.3...v1.32.4) (2026-11-16)


### Performance Improvements

* **form:** build each config schema's form schema once ([#69](https://github.com/glasshome/widget-sdk/issues/69)) ([fa46107](https://github.com/glasshome/widget-sdk/commit/fa461070545118ddaacc48adcb7dfb720dc7c7c0))

## [1.32.3](https://github.com/glasshome/widget-sdk/compare/v1.32.2...v1.32.3) (2026-11-15)


### Bug Fixes

* **theming:** a widget photo backdrop dims under a dark scrim with light words in light mode ([b4c9941](https://github.com/glasshome/widget-sdk/commit/b4c99411c6995c2c0fc3e6bdbcda399f8fbab6a5))
* **theming:** a widget photo backdrop dims under a dark scrim with light words in light mode ([535feea](https://github.com/glasshome/widget-sdk/commit/535feea43703246ffa56e2c598099a9820f0ff62))

## [1.32.2](https://github.com/glasshome/widget-sdk/compare/v1.32.1...v1.32.2) (2026-11-15)


### Bug Fixes

* **light:** on/off-only lights read 100% when on, not 0% ([4a6a141](https://github.com/glasshome/widget-sdk/commit/4a6a141f5f96837c4fbbc094151786f2d08a0998))
* **light:** on/off-only lights read 100% when on, not 0% ([d978360](https://github.com/glasshome/widget-sdk/commit/d978360fb1298458e6dfae4ec8634f0e3e09f0e1))
* **widget:** a hold with nothing more to open shakes the widget instead of opening a popover ([54aeda9](https://github.com/glasshome/widget-sdk/commit/54aeda9aced50220b701e5465a0618aaf1d906c9))


### Performance Improvements

* **widget:** the nothing-more shake listens for its end only while it plays ([81d0cd8](https://github.com/glasshome/widget-sdk/commit/81d0cd82978ed59d6dadefcb7ec28be00a3c57a1))

## [1.32.1](https://github.com/glasshome/widget-sdk/compare/v1.32.0...v1.32.1) (2026-11-06)


### Bug Fixes

* **camera-stream:** full screen inside a shadow root shows its exit and sound controls ([#59](https://github.com/glasshome/widget-sdk/issues/59)) ([c4a9d5f](https://github.com/glasshome/widget-sdk/commit/c4a9d5f494e746bcdf9cab82b12b524ebdf67d3d))

## [1.32.0](https://github.com/glasshome/widget-sdk/compare/v1.31.1...v1.32.0) (2026-11-06)


### Features

* **camera-stream:** image cameras, in-place restarts, sound in full screen and the stream's stage ([#57](https://github.com/glasshome/widget-sdk/issues/57)) ([d5e28f5](https://github.com/glasshome/widget-sdk/commit/d5e28f5ff5f9133ee10b8dd36d6c4bacfba22a7c))

## [1.31.1](https://github.com/glasshome/widget-sdk/compare/v1.31.0...v1.31.1) (2026-11-06)


### Bug Fixes

* **gestures:** widget and panel holds use the ui hold door, which spends the release ([#55](https://github.com/glasshome/widget-sdk/issues/55)) ([f1e6b28](https://github.com/glasshome/widget-sdk/commit/f1e6b2874be240337fcf8d17366c14aaad05817d))
* loading the SDK reads none of the deprecated camera stream helpers ([#53](https://github.com/glasshome/widget-sdk/issues/53)) ([087a740](https://github.com/glasshome/widget-sdk/commit/087a74010021a8bff35c2dd5b402409e2a1c35c9))

## [1.31.0](https://github.com/glasshome/widget-sdk/compare/v1.30.0...v1.31.0) (2026-11-06)


### Features

* CameraStream renders WebRTC and HLS camera video; stream helpers deprecated ([#51](https://github.com/glasshome/widget-sdk/issues/51)) ([b572182](https://github.com/glasshome/widget-sdk/commit/b5721824bbff77f8506a1ec23ecb62a318affaee))

## [1.30.0](https://github.com/glasshome/widget-sdk/compare/v1.29.0...v1.30.0) (2026-11-05)


### Features

* **host:** deprecate instantiateWidget; homes and previews mount sealed ([#48](https://github.com/glasshome/widget-sdk/issues/48)) ([28a894f](https://github.com/glasshome/widget-sdk/commit/28a894f5491ae659ddb4224cb443b37717ad12d8))


### Bug Fixes

* **host:** instantiateWidget is deprecated since 1.30.0, the release that carries it ([#50](https://github.com/glasshome/widget-sdk/issues/50)) ([b04c441](https://github.com/glasshome/widget-sdk/commit/b04c4410284642e8d4e7dd4db7a6a0f6717a15ce))

## [1.29.0](https://github.com/glasshome/widget-sdk/compare/v1.28.0...v1.29.0) (2026-11-05)


### Features

* **panel:** rows slide in device steps, cover four more domains, and draw no control the grant refuses ([1d7659c](https://github.com/glasshome/widget-sdk/commit/1d7659ce3b31bfa376626f076f875e3af7575943))
* **panel:** rows slide in the device's steps, cover climate, humidifier, water heater and valve, and draw no control the grant refuses ([2cae377](https://github.com/glasshome/widget-sdk/commit/2cae377561ee69f82e6ef098f6cb941acf64805c))


### Bug Fixes

* **panel:** a cancelled row slide puts its value back, and the grant is asked once per entity change ([765e85f](https://github.com/glasshome/widget-sdk/commit/765e85fd4b532956f6a15be0cc751fd6d09e4fc0))

## [1.28.0](https://github.com/glasshome/widget-sdk/compare/v1.27.1...v1.28.0) (2026-11-05)


### Features

* **state:** useWidgetState, small values a widget keeps across reloads ([#44](https://github.com/glasshome/widget-sdk/issues/44)) ([256d8bd](https://github.com/glasshome/widget-sdk/commit/256d8bd95dd659104783845130741bc1de743cc1))

## [1.27.1](https://github.com/glasshome/widget-sdk/compare/v1.27.0...v1.27.1) (2026-11-03)


### Bug Fixes

* **deps:** pin @glasshome/widget-contract 0.6.1 ([136ac71](https://github.com/glasshome/widget-sdk/commit/136ac710ca5c41b9e3e79606c439b53605fdb191))
* **gestures:** a cancelled slide puts the value back, and a second finger never starts a widget gesture ([cc66413](https://github.com/glasshome/widget-sdk/commit/cc66413640b42934e1a272c060837dbb5742226c))
* **gestures:** a cancelled slide puts the value back, and a second finger never starts a widget gesture ([a0c175d](https://github.com/glasshome/widget-sdk/commit/a0c175d7eb167c23e5b477062d2cde12380acad1))

## [1.27.0](https://github.com/glasshome/widget-sdk/compare/v1.26.0...v1.27.0) (2026-11-01)


### Features

* **theme:** isDark() and useReducedMotion() follow the home live ([f0d0c04](https://github.com/glasshome/widget-sdk/commit/f0d0c04a0211d0fe6a8966244187524ee59dc157))
* **theme:** isDark() and useReducedMotion() follow the home live ([781d4cc](https://github.com/glasshome/widget-sdk/commit/781d4cccb88a53665c818d6c55c83f09660a882d))
* **types:** deprecate WidgetContext, which no host provides ([3df41b9](https://github.com/glasshome/widget-sdk/commit/3df41b9d5193cf048ee333115966e8979c31882a))

## [1.26.0](https://github.com/glasshome/widget-sdk/compare/v1.25.2...v1.26.0) (2026-11-01)


### Features

* **widget:** the outer Widget reports its shell and tone through onShell, so a host that clips it can draw the outer glow and shadow ([1dc6c7e](https://github.com/glasshome/widget-sdk/commit/1dc6c7eff56294dfe7851499373c1fc99c041586))


### Bug Fixes

* **widget:** a widget whose host draws its halo draws none of its own, so the host's clip leaves no hard-edged shadow at its corners ([57fcd10](https://github.com/glasshome/widget-sdk/commit/57fcd108d6d520d25c0c98db695811b1eeaff4c4))
* **widget:** the outer Widget reports its variant's lift and tone with its shell, so a host that draws its halo matches a minimal or custom variant ([4c699ef](https://github.com/glasshome/widget-sdk/commit/4c699ef30a81ef0f36d3510f84aee244502e57f8))

## [1.25.2](https://github.com/glasshome/widget-sdk/compare/v1.25.1...v1.25.2) (2026-10-23)


### Bug Fixes

* **deps:** pin @glasshome/widget-contract 0.6.0 ([545c4f4](https://github.com/glasshome/widget-sdk/commit/545c4f4219dfdb68f548a0369571da827ece442d))

## [1.25.1](https://github.com/glasshome/widget-sdk/compare/v1.25.0...v1.25.1) (2026-10-22)


### Bug Fixes

* **deps:** pin @glasshome/widget-contract 0.5.1 ([dd6d3ac](https://github.com/glasshome/widget-sdk/commit/dd6d3ac7b52bd8206fc458fe824a2062922ab09e))

## [1.25.0](https://github.com/glasshome/widget-sdk/compare/v1.24.0...v1.25.0) (2026-10-22)


### Features

* **sdk:** ship the export history of every release ([5b0c16d](https://github.com/glasshome/widget-sdk/commit/5b0c16d51ff1be391488512b4419d08861c932fe))
* ship the export history of every release ([f4f05aa](https://github.com/glasshome/widget-sdk/commit/f4f05aa2ec66a663e25416e929523e8b25f31017))


### Bug Fixes

* **deps:** widget-contract 0.5.0 ([312476b](https://github.com/glasshome/widget-sdk/commit/312476ba8339456a26196200837c7f73169858c2))
* **host:** delegateInside's unpin listens passively, so a widget root holds up no touch scroll ([5831a20](https://github.com/glasshome/widget-sdk/commit/5831a2048ab22976ce6df872ce3ea2e7e6c14a72))
* **sdk:** keep the contract's sdk-floor entry external ([744e032](https://github.com/glasshome/widget-sdk/commit/744e0320c4231bacccfb695e38411c085580df99))
* **sdk:** publish backfills the export history and CI checks it against release tags ([c3d577e](https://github.com/glasshome/widget-sdk/commit/c3d577ec328e1f31999f69d96460ed80528e3d38))

## [1.24.0](https://github.com/glasshome/widget-sdk/compare/v1.23.1...v1.24.0) (2026-10-20)


### Features

* **host:** export delegateInside, with event types to listen to passively ([3840525](https://github.com/glasshome/widget-sdk/commit/3840525852492741c4db63e26c138dfc9b8443ce))

## [1.23.1](https://github.com/glasshome/widget-sdk/compare/v1.23.0...v1.23.1) (2026-10-14)


### Bug Fixes

* **deps:** widget-contract 0.4.1 ([8f3f965](https://github.com/glasshome/widget-sdk/commit/8f3f9652a68633703ca0de4c696df9ccbd1ffdfb))
* **preview:** the preview header names the widget without the removed type and size fields ([ce31d3a](https://github.com/glasshome/widget-sdk/commit/ce31d3a64a6d5037f844e507faddca9fb94db0c9))

## [1.23.0](https://github.com/glasshome/widget-sdk/compare/v1.22.2...v1.23.0) (2026-10-11)


### Features

* **vite:** introspect session takes a clock and a worker transport, introspectOnce takes timeoutMs ([152a4ad](https://github.com/glasshome/widget-sdk/commit/152a4adca9a28148a4d564e7a1aa77da788e01e3))


### Bug Fixes

* **deps:** widget-contract 0.4.0 and ui 1.33.0, for the clock and the test doors ([d82f404](https://github.com/glasshome/widget-sdk/commit/d82f404c8f030c6f42bdffab9679032153ac2dde))


### Performance Improvements

* **vite:** schema and example guards take an introspector, one real subprocess test remains ([bd74d01](https://github.com/glasshome/widget-sdk/commit/bd74d010730f8e8017c110f9eb88e8b76f509b49))

## [1.22.2](https://github.com/glasshome/widget-sdk/compare/v1.22.1...v1.22.2) (2026-10-10)


### Bug Fixes

* copyText and useCopyText come from @glasshome/ui, one clipboard implementation for host and widgets ([#29](https://github.com/glasshome/widget-sdk/issues/29)) ([cc77609](https://github.com/glasshome/widget-sdk/commit/cc7760917820d5d9e590e98db79a96fb96175609))

## [1.22.1](https://github.com/glasshome/widget-sdk/compare/v1.22.0...v1.22.1) (2026-10-07)


### Bug Fixes

* **deps:** ui 1.28.0, for spendLongPress ([201c879](https://github.com/glasshome/widget-sdk/commit/201c879f63470256ef55d24467a3887c710af2b1))
* **gestures:** a hold spends the press, so Android's long press stays off the sheet it opened ([ecf1a3c](https://github.com/glasshome/widget-sdk/commit/ecf1a3c1a7cb05d9a010b487645804656e2ff823))

## [1.22.0](https://github.com/glasshome/widget-sdk/compare/v1.21.0...v1.22.0) (2026-10-04)


### Features

* **widget:** the shell's glow lies over neighbouring widgets ([#25](https://github.com/glasshome/widget-sdk/issues/25)) ([4b37906](https://github.com/glasshome/widget-sdk/commit/4b3790614b1fe44c47cf5596ff90da858e89b3e6))

## [1.21.0](https://github.com/glasshome/widget-sdk/compare/v1.20.1...v1.21.0) (2026-10-04)


### Features

* **material:** the lint flags --glass-*, --_* and the retired --material-* names ([38aca4f](https://github.com/glasshome/widget-sdk/commit/38aca4f86cee2cd96d4e74f5397c2ab242ee22c8))
* **material:** the widget shell wears the material's grain ([b3e34fa](https://github.com/glasshome/widget-sdk/commit/b3e34fa59dc51054537c09f7d5736e170979ea0b))
* **material:** useMaterial(), the material fill, and a lint for internal material reads ([5074386](https://github.com/glasshome/widget-sdk/commit/507438617eabadf228ce2eab4b78e54589ceec8f))
* **material:** useMaterial(), the material fill, and a lint for internal material reads ([0e4582b](https://github.com/glasshome/widget-sdk/commit/0e4582b4c2ef87976459c849e88909fa35e9b75c))
* **material:** widgets read --surface-*; any --glass-* or --material-* read warns ([6cde8c9](https://github.com/glasshome/widget-sdk/commit/6cde8c92e977769ab01a96f5ea7570562922c6b0))


### Bug Fixes

* **deps:** ui 1.25.0, for the material terms useMaterial() returns ([9e4ee3e](https://github.com/glasshome/widget-sdk/commit/9e4ee3e05896f6306e2ca1dabf1fb8791e58b3da))
* **material:** the inked widget shell keeps its line above every layer ([9fd10e4](https://github.com/glasshome/widget-sdk/commit/9fd10e422557729e7d4de47d420d8e57129c4b0c))

## [1.20.1](https://github.com/glasshome/widget-sdk/compare/v1.20.0...v1.20.1) (2026-10-04)


### Bug Fixes

* **deps:** ui 1.24.0, for the shared hold length ([4495c66](https://github.com/glasshome/widget-sdk/commit/4495c6698b3c7e4df55949513eb44dda8fede20a))
* every widget answers a hold, from anywhere on it, at the shared hold length ([12ff605](https://github.com/glasshome/widget-sdk/commit/12ff605ad9624be836a6649902d9200e25e74607))
* every widget answers a hold, from anywhere on it, at the shared hold length ([4454ad4](https://github.com/glasshome/widget-sdk/commit/4454ad457aa1d15c3c95067a6bfe2cd15bd8440e))

## [1.20.0](https://github.com/glasshome/widget-sdk/compare/v1.19.0...v1.20.0) (2026-09-29)


### Features

* tell the host which widgets hold and when a hold fires ([600fa5e](https://github.com/glasshome/widget-sdk/commit/600fa5e70d20f4d3c5c23128cb6d022ce7eb8ad2))

## [1.19.0](https://github.com/glasshome/widget-sdk/compare/v1.18.1...v1.19.0) (2026-09-28)


### Features

* **guide:** ship a widget guide for coding agents, checked against the SDK's exports ([3654ba6](https://github.com/glasshome/widget-sdk/commit/3654ba6d19f9a98aeb54881de12294da541a2c51))
* **guide:** widget guide for coding agents ([a4ba34f](https://github.com/glasshome/widget-sdk/commit/a4ba34f1ab1b8ebc2fb919e58a0e31232504bd71))

## [1.18.1](https://github.com/glasshome/widget-sdk/compare/v1.18.0...v1.18.1) (2026-09-28)


### Performance Improvements

* **dialog:** a closed widget dialog builds none of its tabs ([42a5134](https://github.com/glasshome/widget-sdk/commit/42a5134f6c882bfa65d807749551079b4ac25dcf))

## [1.18.0](https://github.com/glasshome/widget-sdk/compare/v1.17.1...v1.18.0) (2026-09-27)


### Features

* **deprecations:** WidgetVariantConfig keeps only styles live; layout, elements, plugins, interactions and extends are deprecated ([b364a12](https://github.com/glasshome/widget-sdk/commit/b364a129ba06b8a1a0c3c3b20553b4af9e06398a))


### Bug Fixes

* **deps:** sync-layer 0.9.1, ui 1.21.1 ([16af1fb](https://github.com/glasshome/widget-sdk/commit/16af1fba0e330279f2c7428cd62d2ebe9066dd8b))

## [1.17.1](https://github.com/glasshome/widget-sdk/compare/v1.17.0...v1.17.1) (2026-09-27)


### Bug Fixes

* **vite:** widget CSS drops self-referencing theme variables, so light mode keeps Geist and shadows ([4c35523](https://github.com/glasshome/widget-sdk/commit/4c355235e7aeef875fa35b9348fa02ee2efeff80))

## [1.17.0](https://github.com/glasshome/widget-sdk/compare/v1.16.0...v1.17.0) (2026-09-27)


### Features

* **config:** field.choice takes icons, field.image takes built-in presets resolved with imageSrc ([9704c3a](https://github.com/glasshome/widget-sdk/commit/9704c3a0bc49248374eacdd8419b37ff366edae5))
* **daylight:** progress through the current day or night from sun.sun ([a99f38b](https://github.com/glasshome/widget-sdk/commit/a99f38ba29a4b9093f3b193cc728d06c935c5a09))
* **panel:** a held tile opens a sheet of only what the tile cannot show ([026423c](https://github.com/glasshome/widget-sdk/commit/026423cd517b474ed4d068dedc0f77544e47c40f))
* **panel:** a sheet wears its tile's look, so the tile reads as growing open ([4b9bd5e](https://github.com/glasshome/widget-sdk/commit/4b9bd5e20e31d7b9c357f1fbb321b77d029b7e01))
* **panel:** an empty tile opens its settings when held, and a widget with nothing extra lands on settings ([d7fad2f](https://github.com/glasshome/widget-sdk/commit/d7fad2f5c2792f1d304da83a6a887f2eec4ad601))
* **panel:** held tiles open a panel, edit mode opens settings, Debug needs Developer Mode ([cc7ca70](https://github.com/glasshome/widget-sdk/commit/cc7ca70c06290fe8faa1c692abe9f8c4e4f3a3e5))
* **panel:** split and keyboard slides, read-only rows, row overrides, and the dock's hold fill on tiles ([d02da5b](https://github.com/glasshome/widget-sdk/commit/d02da5bce82d8a3f1be05c0dbb11f0e2ab533c2f))
* **sdk:** widgets can type a forecast with WeatherForecast and ForecastType ([9265b77](https://github.com/glasshome/widget-sdk/commit/9265b77573da14cec43762d8a4f6de5a97dd127e))
* **sdk:** widgets read the household daylight phase, and wear ui's groups and toggles ([3990b83](https://github.com/glasshome/widget-sdk/commit/3990b83ca760a4b0367895536bd6681768e67f35))
* **theming:** past a 4x4 box the widget icon keeps growing with the short side ([1b9bc7b](https://github.com/glasshome/widget-sdk/commit/1b9bc7bb15072e32122465b7a88c7ee5685abaf2))
* **ui:** ColorDisc and TemperatureBar join the ui re-exports ([e984919](https://github.com/glasshome/widget-sdk/commit/e984919e541bc71f2e0b05852e964645e21b3dbc))
* **vite:** the build refuses a widget that uses useDaylight without declaring a sun read ([410564b](https://github.com/glasshome/widget-sdk/commit/410564bbcecc8b4dbd04ef96b2ba936c85cd7fc3))
* **widget:** the tile anatomy is the SDK's: Widget.Head, Hero, Controls, Stepper, Choice, Action, Chip, Backdrop, Layer and Glyph laid out by Widget.Content, one scale of size tokens, actions that confirm themselves, and a sheet that makes the tile hold and wears its look ([e59155e](https://github.com/glasshome/widget-sdk/commit/e59155ece18ebe51c904b1a52f37228b9a49b23a))


### Bug Fixes

* **deps:** ui 1.20.0, sync-layer 0.9.0, widget-contract 0.3.0 ([811fc1c](https://github.com/glasshome/widget-sdk/commit/811fc1c1abf66b09efb28f624a19b120aa38d74b))
* **dialog:** sheets render when opened, tiles answer the keyboard, and the Widget context keeps the host's fields ([56ab421](https://github.com/glasshome/widget-sdk/commit/56ab421b139e32dc6a6cf822eebad118dc4633a9))
* follow material blur in classic glass widgets ([b622474](https://github.com/glasshome/widget-sdk/commit/b622474b57ec26d529e4ecb2b79354bbc9ea9b21))
* **host:** a widget overlay's document pass leaves no inner node on the event, and a hold keeps its release click ([54b4224](https://github.com/glasshome/widget-sdk/commit/54b4224e1922c3debeb5a84ec1c71b65e2f30c4d))
* **host:** taps reach controls inside a widget's closed root without leaking inner nodes ([5e53624](https://github.com/glasshome/widget-sdk/commit/5e5362411854c121f7f60b54ff82d8b4bfc8464d))
* **icon:** group stack plates match the pill's size and step evenly on both axes ([2cc38ad](https://github.com/glasshome/widget-sdk/commit/2cc38ad05d1c3e7c8bd0dbff56c79579c0d09d28))
* **panel:** a held tile's sheet keeps the dialog's blurred backdrop ([b089eb0](https://github.com/glasshome/widget-sdk/commit/b089eb0bab5345719b3d4dad202a44e69b484efc))
* **panel:** a sheet's icon and title share one axis ([87f89ee](https://github.com/glasshome/widget-sdk/commit/87f89ee8df1a4b4d4a01db442a24dba1f901a846))
* **panel:** the readings strip in a sheet blurs what is behind it, like the buttons ([caf4567](https://github.com/glasshome/widget-sdk/commit/caf4567979df15af79edaf999ce6f4005a841e3f))
* **vite:** Tailwind scans a project's shared folders, never sibling widgets ([275245b](https://github.com/glasshome/widget-sdk/commit/275245bba610415a1562c88637ba5c0f3df57a4f))
* **widget:** past a 4x4 box the icon grows with the short side at the share it has at 4x4 ([0745638](https://github.com/glasshome/widget-sdk/commit/0745638b83e73aeba3f5edda5136028612c2f8a0))
* **widget:** the content caches whether it holds anatomy parts, and a head clears the sheet icon only if it set it ([c44da5a](https://github.com/glasshome/widget-sdk/commit/c44da5aa4b6aa71d96a9b842629c104528d9d1af))
* **widget:** the tile's focus ring sits inside its edge, where the grid cell cannot clip it ([e86a182](https://github.com/glasshome/widget-sdk/commit/e86a1829674259b123a7399c96a7fde254d05f5d))

## [1.16.0](https://github.com/glasshome/widget-sdk/compare/v1.15.1...v1.16.0) (2026-09-22)


### Features

* **dialogs:** the debug tab renders itself from debugData ([f91ac0b](https://github.com/glasshome/widget-sdk/commit/f91ac0bf4842e844df9ffbdfbf713798374635d6))
* **shell:** the card fill follows the theme's material clarity ([4af5fcc](https://github.com/glasshome/widget-sdk/commit/4af5fcc59162a8794732b7b185c12f21ec764831))
* **shell:** the icon disc and slider fill follow the material ([bf8b39d](https://github.com/glasshome/widget-sdk/commit/bf8b39d8fbbcef6ddec611a385d2a08b7ee9cfd2))
* **shell:** the widget shell wears ui's .glass; gradient prop deprecated ([e74fe68](https://github.com/glasshome/widget-sdk/commit/e74fe68e2a6d745e066dad1376c549f68d3e1ae5))


### Bug Fixes

* **deps:** the ui pin follows FactRow into 1.18.0 ([03b8993](https://github.com/glasshome/widget-sdk/commit/03b8993fa2dfbe60800f616bd2c53e1a3d8e9b58))
* **dialogs:** copy from the debug tab copies ([a42a351](https://github.com/glasshome/widget-sdk/commit/a42a35120258c137bcdc552a973784c4870e425a))
* **shell:** a widget without a tone is the plain card, never a neutral wash ([836035c](https://github.com/glasshome/widget-sdk/commit/836035c11074efdac72eff94a3eae77e2afccde2))
* **shell:** the empty state reads theme ink, visible in light mode ([14d56ee](https://github.com/glasshome/widget-sdk/commit/14d56ee3c099ff8e7625fa35a027f14d0b09df21))
* **shell:** the neutral tone paints no wash ([462e9ae](https://github.com/glasshome/widget-sdk/commit/462e9ae9dae764823ee030ad60e6709d549ce6fd))

## [1.15.1](https://github.com/glasshome/widget-sdk/compare/v1.15.0...v1.15.1) (2026-09-12)


### Bug Fixes

* **vite:** the config-shape hash reaches inside properties ([#9](https://github.com/glasshome/widget-sdk/issues/9)) ([cd2fb63](https://github.com/glasshome/widget-sdk/commit/cd2fb6366aef6c346ea7701e8a50b15380f5c1ee))

## [1.15.0](https://github.com/glasshome/widget-sdk/compare/v1.14.3...v1.15.0) (2026-09-12)


### Features

* **config:** field.choice takes labels, field.icon takes a description ([06a23d2](https://github.com/glasshome/widget-sdk/commit/06a23d2e68362dce876c13772477dafbd3d2e67e))
* **config:** field.choices, a multi-select over a fixed set ([6e32ccd](https://github.com/glasshome/widget-sdk/commit/6e32ccdb958cf8f9a47d25b5e26af0677b77886f))
* **context:** ctx.viewer, who is looking ([ac1e0b4](https://github.com/glasshome/widget-sdk/commit/ac1e0b4659832578846a2468416a324c67d51be3))
* **context:** dashboard name, icon and area on the widget context ([efdb225](https://github.com/glasshome/widget-sdk/commit/efdb22505b180013c5e6cb20282f652ce1078ef2))
* **deprecations:** iconify-icon is deprecated; Icon ships from the SDK ([129748f](https://github.com/glasshome/widget-sdk/commit/129748f5bfcbd07b747bd9f3ac497b9fa37120d0))
* **ui:** SectionIcon, SectionTitle and CountPill join the gated barrel ([ec2869c](https://github.com/glasshome/widget-sdk/commit/ec2869cf742db723f2268e3e025e0cf91e03c9f5))


### Bug Fixes

* **deps:** pin ui 1.14.0, which resolves its own json-schema types ([6db8ebd](https://github.com/glasshome/widget-sdk/commit/6db8ebdf6465bd3751618b5c26611d59d244f0f3))
* **vite:** a replaced introspect worker's late exit no longer fails the successor's request ([#5](https://github.com/glasshome/widget-sdk/issues/5)) ([342fb01](https://github.com/glasshome/widget-sdk/commit/342fb01b3dca7d2fda32a0084afc62c659f9542a))

## [1.14.3](https://github.com/glasshome/widget-sdk/compare/v1.14.2...v1.14.3) (2026-09-03)


### Bug Fixes

* **deps:** ui 1.8.0 ([8a3fe52](https://github.com/glasshome/widget-sdk/commit/8a3fe52a2c7e2f2d4b8d3955c83aca8bd6d7086d))

## [1.14.2](https://github.com/glasshome/widget-sdk/compare/v1.14.1...v1.14.2) (2026-09-03)


### Bug Fixes

* **deps:** widget-contract 0.2.1, sync-layer 0.8.1 ([a4fcebf](https://github.com/glasshome/widget-sdk/commit/a4fcebf90ce1c0af47374251bc769e1ad9e90007))
* **shell:** keep the shell's radius utility, align the token to it ([127db7d](https://github.com/glasshome/widget-sdk/commit/127db7d47cb1e0eba2d388ef1dd81c4dc5216008))
* **shell:** one radius token for shell, content and fill ([15e86bd](https://github.com/glasshome/widget-sdk/commit/15e86bd9e4d2348f4fb429f3f2fe27413583957a))
* **shell:** widget labels read the theme's muted ink, not a fixed alpha ([e080d71](https://github.com/glasshome/widget-sdk/commit/e080d71e9d461d66a7e2a655fc2333a6d01f0d6c))

## [1.14.1](https://github.com/glasshome/widget-sdk/compare/v1.14.0...v1.14.1) (2026-08-30)


### Bug Fixes

* **vite:** skip schema-hash write when unchanged ([5502f44](https://github.com/glasshome/widget-sdk/commit/5502f44faa8a6d25b948eee9f62d05212c2d2df4))

## [1.14.0](https://github.com/glasshome/widget-sdk/compare/v1.13.0...v1.14.0) (2026-08-30)


### Features

* **deps:** @glasshome/ui 1.7.0 ([53032d3](https://github.com/glasshome/widget-sdk/commit/53032d343e42ab31d467842b258e005f523c0d61))
* **ui:** re-export Tabs and the ResponsiveDialog body, footer and close parts ([4379edf](https://github.com/glasshome/widget-sdk/commit/4379edf0495894481cd127421dd6e4f38cc8924f))


### Bug Fixes

* **dialogs:** the footer follows the tab the dialog actually shows ([f9267a1](https://github.com/glasshome/widget-sdk/commit/f9267a1f24228b50a4c6100f62c3ac87e1e5b28a))
* **test:** resolve ui the way a consumer does ([7b10e4c](https://github.com/glasshome/widget-sdk/commit/7b10e4cf796fba7944e828bad85a63bacdd19c63))

## [1.11.1] - 2026-08-23

### Fixed

- Widget CSS no longer contains hex colors with alpha (`#0000`, `#rrggbbaa`).
  Some embedded WebViews (Shelly Wall Display) drop those declarations, which
  left the native gray button box visible behind every raw `<button>` in a
  widget and silently removed translucent shadows. Both `glasshomeWidgets()`
  and `glasshomeWidget()` now keep `transparent` / `rgba()` in the built CSS.

## [1.11.0] - 2026-08-18

### Changed

- `bun widget connect` rebuilds faster and no longer fails with `spawnSync ...
  ETIMEDOUT` after the editor has been sitting idle. Every save used to start a
  fresh process to read the built bundle; the session now keeps one running and
  reuses it. A widget that hangs or crashes while being read still fails that
  save, and no longer takes the rest of the session with it.

### Added

- `GLASSHOME_WIDGET_NO_WORKER=1` restores the old one-process-per-save
  behaviour, in case the reused worker misbehaves.

## [1.10.3] - 2026-08-16

### Fixed

- Builds on Windows failed at validation with "Only URLs with a scheme in:
  file, data, and node are supported ... Received protocol 'c:'": the
  introspection step imported the built bundle by filesystem path, which
  Node's ESM loader reads as a URL scheme on drive-letter paths. It now
  imports a `file://` URL.
- `@glasshome/ui` is a required peer again. 1.10.0 marked it optional, so a
  fresh project no longer received it on `bun install` and every build failed
  with "@glasshome/ui is required to build widgets". The runtime is still
  host-provided; the build reads its theme styles and types.

## [1.10.0] - 2026-08-13

### Added

- `useCalendarEvents(entityId, options?)` — live events for a Home Assistant
  calendar entity, with `CalendarEvent`, `CalendarEventsData` and
  `CalendarWindowOptions` types. Backed by `calendar/event/subscribe`,
  ref-counted per entity and resubscribed after a reconnect. This restores
  calendar access for widgets, which lost it when `state.conn` left
  sync-layer's widget-reachable entry in 0.6.0; the hook is read-only and
  cannot reach service calls, so it is a narrower path than the raw
  connection it replaces.
- Service calls can request Home Assistant's service response. Pass
  `{ returnResponse: true }` as the fifth argument to the `callService` from
  `useWidgetContext()`, for services such as `todo.get_items` that return
  data. Capability checks are unchanged: the flag only asks HA to include its
  response.

### Changed

- `ServiceCallFn` returns `Promise<unknown>` instead of `Promise<void>`, to
  carry the service response above. `await callService(...)` is unaffected,
  and the `useService()` shortcuts (`turnOn`, `turnOff`, `toggle`) still
  return `Promise<void>` since commands have no response. Only code that
  assigns `callService` somewhere a `Promise<void>`-returning function is
  required needs a change.

### Note

- Requires `@glasshome/sync-layer` 0.7.0.

## [1.9.2] - 2026-08-10

### Fixed

- `syncLayerImportGuard` enforces its contract again. It detected direct
  `@glasshome/sync-layer` imports in `resolveId`, but rollup consults
  `rollupOptions.external` before plugin resolve hooks, so an externalized
  specifier never reached it: under Vite 8 a widget importing the store directly
  built clean. Detection moved to a `transform` source scan, the same approach
  `uiImportGuard` uses. A widget that bundles its own store copy is disconnected
  from live state, which is why this fails the build rather than warning.
- `@glasshome/ui` is an **optional** peer. It is served by the host, so requiring
  it told every widget project to install a package it never needs; 1.9.0
  declared it as a hard peer to make the SDK's own types resolve.

## [1.9.1] - 2026-08-10

### Fixed

- The host entry reaches `WidgetCtx` by package name rather than a relative
  path, so a host and its widgets share one context instance
  (`scripts/check-host-singleton.ts` gates it).
- The direct-`@glasshome/ui`-import build warning names each offending file once
  per run instead of once per widget bundle. A module shared by every widget was
  restated in every build: 49 widgets meant 55 warnings for 6 files.

## [1.9.0] - 2026-08-08

### Added

- `field.list(item, opts)` renders an add/remove/reorder list of sub-forms.
  `max` is required (hard ceiling 24, since every item is a rendered subtree and
  usually an entity subscription), nesting is depth 1 only (a list inside a
  list throws at definition time, including one hidden in a `variants` branch),
  and `labelField` must name a field present in every item shape.
- `field.variants(discriminator, variants, opts)` builds a discriminated union,
  with optional shared fields merged into every variant and labels for the
  form's kind selector.
- `useWidgetDimensions()`: measured shell dimensions from a context only
  `<Widget>` provides. It throws when called from the top-level widget scope
  instead of silently reading the host stub's (0,0).
- 21 `@glasshome/ui` primitives are re-exported through the main SDK barrel, so
  `sdkVersion` gates them. `@glasshome/ui` stays a host singleton via vite
  externals.
- The build writes the bundle-only facts (config schema, `defaultConfig`,
  `examples`, `configVersion`) into the manifest. Strictly additive: nothing the
  manifest already declares is overwritten. Until now every build derived a
  widget's config schema and threw it away, so no widget had ever published its
  config shape.
- Widget shells wear the shared glass material: variants carry the `CARD_BLUR`
  recipe via `--widget-backdrop`, and `tokens.css` consumes `var(--glass-frost)`
  natively, replacing the bespoke `--gh-pb-*` channel.

### Fixed

- `WidgetDialog` validates the draft against the widget's schema before saving.
  An invalid config used to reach the host and fall back to defaults, silently
  wiping the user's configuration; failures now feed the injected `SchemaForm`'s
  errors instead.
- `examples` entries are validated against the widget's `configSchema`, not just
  shape-checked. An example that satisfies the TypeScript type can still violate
  the runtime constraints the type cannot express (enum members, min/max,
  required fields), which published a storefront picture of a broken widget.
- A failed introspection is fatal. It was a silent return, then a warning, both
  of which left a green build with examples and config schema unvalidated.

### Deprecated

<!-- major-none: history -->
- `ctx.dimensions` (removed in 2.0.0). Use `useWidgetDimensions()`.
<!-- major-none: history -->
- Direct `@glasshome/ui` imports (removed in 2.0.0). Import the same export from
  `@glasshome/widget-sdk`. They keep working but warn at build.

### Removed

- The dead `isEditMode` field on `ReactiveWidgetContext`. Nothing read it.

### Changed

- `@glasshome/sync-layer` peer bumped to 0.5.0.

## [1.4.0] - 2026-07-02

### Added

- **Config API: declare widget config without importing zod.** `defineConfig` +
  `field.*` (`title`, `text`, `number`, `toggle`, `choice`, `entities`, `entity`,
  `area`, `stringList`, `group`) plus the `Infer<>` type. zod becomes a hidden
  implementation detail deduped in the SDK vendor chunk (~55KB off every widget).
- `z` is re-exported from the SDK (`import { z } from "@glasshome/widget-sdk"`) as a
  permanent advanced escape hatch for schemas the config API can't express.
- Deprecation registry (`@glasshome/widget-sdk/deprecations`) drives runtime
  warn-once, the `bun widget build` source lint, and the generated deprecations table.

### Deprecated

- `widgetFields.*` and building a widget's `configSchema` with raw `z.object({...})` <!-- major-none: history -->
  are deprecated (removed in 2.0.0). Migrate to `defineConfig` + `field.*`.
  `bun widget build`/`connect` warns on each usage; `bun widget migrate config`
  auto-migrates most cases. Deprecated helpers keep working until 2.0.0.

### Upcoming — v2 (breaking)

- **2.0.0 removes `widgetFields` and the raw-zod config path.** `field.*` /
  `defineConfig` become the only way to declare config. The `z` re-export is NOT
  removed: it stays a permanent escape hatch. Migrate before 2.0.0 using the codemod.

## [1.2.0] - 2026-06-14

### Added

- `widgetFields.entityIds(domain, options?)` and
  `widgetFields.singleEntity(domain, options?)` accept an optional
  `{ deviceClass }` to scope the entity picker to a single device class
  (e.g. `widgetFields.entityIds("sensor", { deviceClass: "temperature" })`).
  Emitted as `deviceClass` in the field metadata; the host's config form <!-- major-none: history -->
  filters the picker accordingly. Backward compatible: the option is
  optional and existing calls are unchanged.

## [0.5.1] - 2026-06-04

Additive groundwork for the upcoming energy widget suite. No breaking
changes; all existing API is untouched.

### Added

- `svgColors`: seven energy color tokens (`solar`, `grid`, `battery`, `ev`,
  `home`, `positive`, `negative`) as OKLCH strings, each with `fill`
  (20% color-mix for area fills), `stroke`, and `solid` channels, plus the
  `SvgColorKey` union type.
- `useReducedMotion()`: reactive accessor over the
  `prefers-reduced-motion` media query. SSR-safe.
- `useIntersectionPause(el)`: accessor that turns `true` while the element
  is outside the viewport, for pausing animations offscreen. SSR-safe.
- `monotoneCubicPath(points)`: the monotone cubic Hermite spline previously
  duplicated inside widgets, now exported from a single shared module.

## [0.5.0] - 2026-05-30

Visual scale moves to pure CSS. The widget shell already declared
`container-type: size; container-name: widget;`, but every icon/text/padding
value was still computed in JS via the `WidgetSize` tier classifier
(`gridWidth = round(width / 150)` etc.). This release deletes the classifier
and drives all visual scale from CSS custom properties + container queries
on `.glasshome-widget`. Widgets at the same rendered box scale identically
without a tier-bucket discontinuity, and resize is smooth instead of stepped.

`useWidgetContext()` shrinks to host RPC, edit mode, and raw measured
dimensions. Widgets that branch rendered content on size (media-player,
weather, area, clock) read `ctx.dimensions().width` / `.height` directly and
apply their own pixel thresholds; no shared tier enum.

Bundle: 50.78 kB → 43.67 kB (gzip 14.99 → 12.61 kB).

### Breaking changes

- **`WidgetSize` enum removed.** `xs`/`sm`/`md`/`lg`/`xl` is no longer the
  scaling primitive. `ctx.size()` is gone. Widgets that previously gated on
  size should read `ctx.dimensions().width` / `.height` and apply pixel
  thresholds (e.g. `d.width <= 300` to replace `size === "xs" || size === "sm"`).
- **`WidgetOrientation` enum removed.** `ctx.orientation()` and
  `ctx.contentLayout()` are gone. CSS container queries on
  `.glasshome-widget` swap content layout direction automatically
  (`@container widget (min-aspect-ratio: 1) and (max-height: 149px)` flips
  the row layout). The `WidgetSliderFill` direction toggle is CSS-driven
  via `@container widget (max-aspect-ratio: 1)` and reads
  `--widget-fill-value`.
- **`WidgetDimensions` shape change.** No more `gridWidth` / `gridHeight`
  fields; just `{ width, height }` in raw CSS px.
- **`WidgetContextValue` removed.** Superseded by `ReactiveWidgetContext`
  (host RPC + edit mode + dimensions).
- **`BridgeableWidgetContext` and `BridgeFns` removed.** Hosts no longer
  need to provide a stub provider that the inner `<Widget>` writes into.
  Host `WidgetSlot` implementations should provide a plain
  `{ isEditMode, updateConfig, dimensions: () => ({ width: 0, height: 0 }) }`
  literal; the shell measures itself.
- **`SpacingScale` type removed.** Internal spacing tables (`S1`–`S4`) are
  gone from JS; gap and padding now flow through `--widget-gap` and
  `--widget-pad` CSS vars defined on the shell.
- **`useWidgetGestures` orientation argument is no-op.** The gesture
  library already runs its own size observer for `slide.orientation:
  "auto"`; callers should drop the second argument. The slide-orientation
  type alias is now internal to the gestures module.
- **Slot text CSS class contract.** `Widget.Title`, `Widget.Status`,
  `Widget.Value`, and badge nodes now render with SDK-owned classes
  (`.glasshome-widget-title`, `.glasshome-widget-status`,
  `.glasshome-widget-value`, `.glasshome-widget-badge`) and read scale from
  CSS vars. Tailwind text-size classes inside slot components are gone.
  Hosts that styled these elements via Tailwind utilities should switch
  to the CSS-var override path.
- **Pixel classifier deleted.** `classifySize`, `detectOrientation`,
  `detectContentLayout` private helpers and the `150 × 75` cell-size
  constants are removed.

### Removed (since 0.4.1)

- **Design system runtime tables.** `framework/design-system/spacing.ts` and
  `framework/design-system/typography.ts` deleted. Replaced by `clamp()`
  formulas and container-query rules on the shell in
  `framework/theming/tokens.css`.
- **`framework/types.ts` types.** `WidgetSize`, `WidgetOrientation`,
  `WidgetDimensions`, `WidgetContextValue`, `SpacingScale` removed from
  the file and from the public surface (`WidgetDimensions` re-defined in
  `hooks/use-widget-context.ts` with the new `{ width, height }` shape).
- **Bridgeable stub types.** `BridgeableWidgetContext` and `BridgeFns` no
  longer exported from `hooks/use-widget-context.ts` or the root entry.

### Added

- **CSS scale tokens on `.glasshome-widget`.** `--widget-icon-box`,
  `--widget-icon-glyph`, `--widget-pad`, `--widget-gap`,
  `--widget-title-size`, `--widget-subtitle`, `--widget-status-size`,
  `--widget-value-size`, `--widget-badge-size`. Each is
  `clamp(min, N·cqmin|cqi, max)` so widgets at the same rendered box
  match exactly while still scaling smoothly on resize. Host stylesheets
  can override these vars to retune density without touching JS.
- **`--widget-fill-value` channel.** `WidgetSliderFill` writes a single
  custom property (0–100). The shell's container query picks horizontal
  versus vertical clip-path direction.
- **`ctx.dimensions()` raw px accessor.** Backed by an internal
  `createElementSize` on the shell element. Widgets that need to branch
  rendered content (mount thumbnails on small, full controls on large,
  etc.) read this and apply their own pixel thresholds.

### Host migration notes

- `WidgetSlot`-style host components no longer need a bridgeable stub.
  Replace the bridge object with a plain `ReactiveWidgetContext` literal.
  The inner `<Widget>` measures itself via its own resize observer.
- Built-in widgets in this monorepo (`packages/public/widgets/`) have been
  updated in lockstep; external widgets that referenced `ctx.size()`,
  `ctx.orientation()`, or `ctx.contentLayout()` need the same edits.
- Widget manifest `sdkVersion` ranges should now include `^0.5.0`. The
  shared widget bundle peer-deps on `@glasshome/widget-sdk ^0.5.0`.

[0.5.0]: https://github.com/glasshome/widget-sdk/releases/tag/v0.5.0

## [0.4.1] - 2026-05-17

Dead-export trim. Files that are still used internally (variant system,
`cn`, `spacing`, `typography`, `WIDGET_Z`, `format-value`, `interpret-value`,
`entity-aggregation`, `empty-state` type, `to-form-schema`) remain in the
source tree but are no longer re-exported from the public package surface.
Bundle dropped from 70.56 kB to 50.74 kB (gzip 19.40 kB to 14.97 kB).

### Removed

- **Variant system public exports.** `builtInVariants`, `classicGlass`,
  `compactHorizontal`, `minimal`, `applyCssVars`, `applyLayout`,
  `composeVariants`, `createFlexLayout`, `extendVariant`, `getBuiltInVariant`,
  `getBuiltInVariantIds`, `isBuiltInVariant`, `mergeVariants`. The
  `framework/variants/` directory stays in-tree because `Widget.tsx` and three
  internal widgets still resolve `variant="classic-glass"` through it; the
  variants are simply no longer part of the published API.
- **Theming color palette.** `colors.ts` and its exports (`GRADIENT_NAMES`,
  `GRADIENT_PRESET_KEYS`, `GRADIENT_PRESETS`, `GradientPreset`, `getGradient`,
  `getGradientFromString`, `gradientColorPresets`, `stateColors`,
  `WidgetColorPreset`). The channel API (`tone`/`color`/`colorTo`/`gradient`)
  on `<Widget>` is the only supported color path.
- **Dead components.** `WidgetSubtitle`, `WidgetMetrics`, `WidgetEmptyState`
  component, `WidgetStack` layout, `Glow` background. `Widget.Subtitle`,
  `Widget.Metrics`, `Widget.EmptyState` compound members are detached from
  `Widget`. The `emptyState` prop on `<Widget>` still renders the inline
  empty-state UI.
- **Dead hooks.** `useDebugData`, `useWidgetConfig`, `useWidgetEntity`,
  `useWidgetForm`, `useWidgetResponsive`, plus their option/return types.
  `warnIfStub` is no longer exported (the helper itself is removed).
- **Dead utils.** `cn`, `formatValue`, `interpretValue`, `createEmptyStateConfig`
  and the `EmptyStateConfigOptions` / `WidgetEmptyStateConfig` types from
  the public surface; `isEntityAvailable`, `getEntityState`,
  `countEntitiesByState`, `countAvailableEntities`, `allEntitiesInState`,
  `anyEntityInState` removed entirely. `getEntityAttribute`,
  `isEntityActive`, `countActiveEntities` remain.
- **Design system exports.** `spacing`, `getSpacingClass`, `typography`,
  `WIDGET_Z`, `WidgetZIndex` un-exported. Files stay in-tree because internal
  components still consume them.
- **`createEntity` and `Entity` type.** The signal infrastructure was dead
  legacy from before the sync-layer port. Widgets read entities from
  `useWidgetEntityGroup` or `EntityView` props.
- **`getThemeToken`.** Only `isDark` remains in `theme.ts`.
- **Schema exports.** `PublishBodySchema`, `PublishConfirmSchema`,
  `PublishRequestSchema`, `GridSizeSchema`, `parseGridSize`,
  `serializeGridSize` removed from the root entry. The dedicated
  `@glasshome/widget-sdk/schemas` subpath still exports
  `WidgetManifestSchema` and `formatSchemaError`.
- **`toFormSchema` and `extractDefaults`.** Used internally by
  `define-widget.ts` and `WidgetDialog.tsx`; no longer part of the public
  surface (file stays in-tree).
- **Public type surface trim.** `AbsoluteLayoutStrategy`, `BaseComponentProps`,
  `CustomLayoutStrategy`, `ElementConfig`, `FlexLayoutStrategy`,
  `GestureConfig`, `GradientConfig`, `GridLayoutStrategy`, `HoldGestureConfig`,
  `ImageOverlay`, `InteractionConfig`, `LayoutStrategy`, `PositionConfig`,
  `SlideGestureConfig`, `SpacingScale`, `VariantPlugins`, `VariantRegistry`,
  `WidgetElement`, `WidgetVariant`, `AggregationPreset` (kept as it's still
  exported via hooks for `useWidgetEntityGroup`). `GradientConfig`,
  `ImageOverlay`, `BaseComponentProps`, `WidgetVariant` removed from the
  source file. The rest stay internal for `variants/`, `gestures/`,
  `design-system/`.

[0.4.1]: https://github.com/glasshome/widget-sdk/releases/tag/v0.4.1
[0.4.0]: https://github.com/glasshome/widget-sdk/releases/tag/v0.4.0

## [0.4.0] - 2026-05-17

The widget visual system release. A single CSS-var channel now drives icon color,
glow, and shell gradient across every widget. Tones encode meaning; the oklch
palette delivers low-opacity vibrancy; dark/light mode swaps at the root with no
widget-side authoring.

### Breaking changes

- **Removed `WidgetIcon` `glow` prop.** The icon glow is now driven by the channel
  via `--widget-glow-strength`. Authors who set `glow` on a per-icon basis must
  migrate to `<Widget tone="...">` or `<Widget color="...">` on the parent.
- **Removed `WidgetIcon` `dynamicColor` prop.** Dynamic color now flows through
  `<Widget.Icon color="...">` (the standard channel override path). The light
  widget's entity-derived bulb color is the reference migration.
- **Removed `ColorVariant` type export.** State-driven coloring goes through the
  tone enum (`"success" | "warning" | "danger" | "info" | "neutral" | "accent"`).
- **Removed `adaptive-color.ts` and its exports.** Per-mode adaptation is now
  handled by the envelope CSS vars (`--widget-grad-strength`,
  `--widget-glow-default`, `--widget-border-highlight`) defined at `:root` and
  `.dark`.
- **Removed `HVAC_MODE_COLORS` Tailwind class map.** Climate widget consumers
  must use `<Widget color colorTo>` with oklch values.
- **Trimmed public type surface.** Internal component `Props` interfaces
  (`GlowProps`, `WidgetSliderFillProps`, `WidgetContentProps`,
  `WidgetEmptyStateProps`, `WidgetIconProps`, `WidgetMetricsProps`,
  `WidgetMetricsComponent`, `WidgetMetricsItemProps`, `WidgetStatusProps`,
  `WidgetSubtitleProps`, `WidgetTitleProps`, `WidgetValueProps`,
  `WidgetEmptyStateConfig` (Widget.tsx duplicate), `WidgetProps`,
  `WidgetComponent`, `CursorDef`, `GestureHandlers` re-export from hooks,
  `WidgetStackProps`, `InjectTokensRoot`) are no longer exported. Consumers
  use the components via JSX, not by importing Props.

### Added

- **Channel API.** Four CSS variables flow through every Widget instance:
  `--widget-color`, `--widget-gradient`, `--widget-icon-color`,
  `--widget-glow-strength`. Authors set them via `<Widget tone>`, `<Widget color>`,
  `<Widget colorTo>`, `<Widget gradient>`, and `<Widget.Icon color>` props.
- **`injectTokens()` helper.** Injects the SDK tokens stylesheet into `<head>`
  with DOM and module-level idempotency guards. Wired into `Widget` `onMount`.
- **`ToneSchema` and `Tone` exports.** Zod schema + type for the six-tone
  semantic enum.
- **Retuned oklch tone palette.** Six tones (`success`, `warning`, `danger`,
  `info`, `neutral`, `accent`) tuned for vibrancy at 20% alpha in both modes.
- **Per-mode envelope variables.** `--widget-grad-strength`,
  `--widget-glow-default`, `--widget-border-highlight` differ between `:root`
  and `.dark` so widgets adapt without authoring `dark:` classes.
- **`@property --widget-color`.** Declared with `<color>` syntax and
  `inherits: true` so state-driven color transitions animate smoothly via CSS.
- **WidgetSliderFill channel wiring.** Slider stripe and glow read
  `var(--widget-color)` with `--widget-icon-color` as an optional override.

### Changed

- **Widget shell collapsed to a single `<div>`** with the gradient computed by
  a single SDK rule using `color-mix(in oklch, ...)` at asymmetric stops.
- **WidgetIcon rewritten** for channel consumption; previous `shadow-[...]`
  Tailwind arbitrary classes removed.
- **Glow migrated to channel.** No per-call color props.
- **Empty-state and loading states migrated off Tailwind** to channel-driven
  styling.
- **Mobile and desktop gesture grammars split.** Gestures bind on the Widget
  container with touch-action derived from gesture orientation.

### Fixed

- **`tokens.css?raw` type emit.** Added sibling ambient declaration plus a
  triple-slash reference in `tokens.ts` so downstream consumers compiling SDK
  source via the `@glasshome/source` customCondition resolve the `?raw` query
  at type-check time.
- **Auto-contrast icon glyph.** Removed the `text-foreground` fallback that
  caused incorrect glyph contrast on saturated channel backgrounds.
<!-- major-none: history -->
- **EntityView timestamps.** Reverted to `Date` for backward compat after a
  brief Date-to-string detour.
- **Cached widget rect.** `useWidgetGestures` reads from the ResizeObserver
  cache in `onPointerMove` rather than re-measuring (perf fix from Phase 01).
- **Widget Save button reactivity** and scrollbar gutter reservation in the
  config dialog.

### Removed

- `adaptive-color.ts` module and exports.
- `ColorVariant` type.
- `HVAC_MODE_COLORS` Tailwind class map.
- `WidgetIcon` `glow` and `dynamicColor` props.
- `src/framework/design-system/index.ts` barrel (dead, all consumers used direct file paths).
- `vite-plugin-externalize-deps` devDependency (never referenced by `vite.config.ts`).
