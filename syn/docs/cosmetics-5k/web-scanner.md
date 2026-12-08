# Web live scanner — implementation gate

Source reviewed: apps/mobile/src/app/index.tsx and scan/session.ts.
Current native camera is explicitly excluded on web (Platform.OS !== 'web').
Existing check(type,data) routes through startBarcode and must remain the single evaluation path.
Do not change native CameraView, label capture, manual entry, existing GS1 parsing, or product verdicts.

Proposed web-only component: camera permission initiated by user; HTTPS getUserMedia with rear-facing preference; inline muted video; local decoder (ZXing browser, exact version pinned after dependency/lockfile validation); optional BarcodeDetector when supported. No remote script or frame upload. Map decoder symbologies explicitly; preserve UPC-E semantics and leading zeros. Stop tracks and decoding on unmount, successful scan, route blur, tab switch and pagehide; ignore stale callbacks. Handle denied permissions, missing camera, unsupported browser, timeout and decoder errors with existing manual/photo/label fallback. Suppress duplicate events while checking. Never infer authenticity from a barcode.

Acceptance: real iPhone Safari and Android Chrome; desktop camera/no-camera; permission denied then recovery; valid/invalid GTIN, EAN8/EAN13/UPCA/UPCE, QR/DataMatrix; rotated/curved/dim/glare samples; no camera active after exit; native regression; network failure and unknown product. Confirm deployed web source matches this Expo application before integration. Dependency install, lockfile update, typecheck, automated tests and physical phone test are required before merge. No production deployment authorized.

References: https://github.com/zxing-js/browser ; https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia ; https://developer.mozilla.org/en-US/docs/Web/API/Barcode_Detection_API
