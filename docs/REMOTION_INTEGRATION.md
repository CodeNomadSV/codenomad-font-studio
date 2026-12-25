# Optional Remotion Integration Guide

CodeNomad Font Studio has **zero dependency on Remotion**, and works independently for any design or video tool.

If you use **Remotion**, you can export your brand typography settings as a Remotion-compatible JSON manifest:

1. Configure your brand palettes and font roles in **Brand Lab**.
2. Click **Export / Backup ▾ → Optional Remotion Config (JSON)**.
3. Copy **only fonts you are legally licensed to embed/bundle** into your Remotion project's `public/fonts/` folder.
4. Load each local font in Remotion using `@remotion/fonts`:

```tsx
import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

await loadFont({
  family: "YourLicensedFont",
  url: staticFile("fonts/YourLicensedFont-Bold.ttf"),
  weight: "700",
});
```

See [examples/remotion-export-sample.json](../examples/remotion-export-sample.json) for the exported JSON format.
