// Saving a generated file (the character-card PNG) from inside whatever
// surface hosts the editor.
//
// A programmatic anchor click on a blob URL — the usual "download"
// trick — is silently swallowed by iOS app WebViews that don't
// implement download handling: no file, no error, nothing. That is
// exactly what happened to the card PNG in an iOS app WebView. On
// Apple touch devices the working route is the system share sheet
// (navigator.share with a File), where "Save to Files" stores the
// exact bytes. Desktop browsers download blob anchors reliably, so
// they keep the plain download.
//
// "Save Image" / saving to Photos is deliberately never suggested:
// Photos may re-encode the picture, which strips the embedded
// character-card data out of the PNG.

export type SaveMethod = "share" | "download";

/** iPhone/iPad/iPod, including iPads that report a Mac platform. */
export function isAppleTouchPlatform(
  userAgent: string,
  platform: string,
  maxTouchPoints: number,
): boolean {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return true;
  // iPadOS Safari/WebViews claim to be a Mac; touch points give it away.
  return platform === "MacIntel" && maxTouchPoints > 1;
}

interface ShareCapableNavigator {
  canShare?: (data: { files: File[] }) => boolean;
  share?: (data: { files: File[]; title?: string }) => Promise<void>;
}

/** True when this browser can hand a file to the system share sheet. */
export function canShareFile(
  nav: ShareCapableNavigator,
  file: File,
): boolean {
  try {
    return (
      typeof nav.share === "function" &&
      typeof nav.canShare === "function" &&
      nav.canShare({ files: [file] })
    );
  } catch {
    return false;
  }
}

/**
 * Which save route to offer. Share sheet on Apple touch devices (where
 * blob downloads get swallowed) and on other touch-first devices that
 * support file sharing; plain download everywhere else, including
 * desktop browsers that also happen to support sharing.
 */
export function preferredSaveMethod(input: {
  appleTouch: boolean;
  coarsePointer: boolean;
  canShare: boolean;
}): SaveMethod {
  if (input.canShare && (input.appleTouch || input.coarsePointer)) {
    return "share";
  }
  return "download";
}

export type ShareOutcome = "shared" | "cancelled";

/**
 * Open the share sheet for one file. Resolves "cancelled" when the
 * person dismisses it (not an error); rejects with the real error
 * otherwise so the caller can show it and offer a fallback. Must be
 * called from the click handler without awaiting anything first, or
 * Safari drops the user-activation the share sheet requires.
 */
export async function shareFile(
  nav: ShareCapableNavigator,
  file: File,
): Promise<ShareOutcome> {
  if (typeof nav.share !== "function") {
    throw new Error("This browser has no share sheet for files.");
  }
  try {
    await nav.share({ files: [file], title: file.name });
    return "shared";
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return "cancelled";
    }
    throw error;
  }
}
