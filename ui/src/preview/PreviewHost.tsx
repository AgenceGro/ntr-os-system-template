import React from "react";
import { NtrPreviewStudio, type NtrPreviewModule } from "@ntr-os/preview";

// Auto-discover every colocated `*.preview.tsx` file in `ui/src/**` (dev-only; tree-shaken in production).
const PREVIEW_LOADERS = import.meta.glob<NtrPreviewModule>("../**/*.preview.tsx");

export function PreviewHost({ path }: { path: string }) {
  const initialSlug = path.replace(/^\/__preview\/?/, "").split("/")[0]?.trim().toLowerCase() || "";
  return (
    <NtrPreviewStudio
      loaders={PREVIEW_LOADERS}
      initialSlug={initialSlug}
      brandTitle="System Preview"
      includeUiCatalog
      useMockShell
    />
  );
}

export default PreviewHost;
