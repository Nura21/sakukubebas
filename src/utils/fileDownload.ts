import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

async function blobToBase64(blob: Blob): Promise<string> {
  const arrayBuffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function isMobileWebBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isTouchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)')?.matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
  return /iPhone|iPad|iPod|Android/i.test(ua) || isTouchMac || isStandalone;
}

/**
 * Shares or downloads a generated Blob cleanly across:
 * 1. Native Android/iOS Capacitor (Filesystem Cache + native Share Sheet)
 * 2. iOS/Android PWA & Mobile Safari (Web Share API with file -> Save to Files / AirDrop / WhatsApp)
 * 3. Desktop web browsers & graceful fallback (standard <a download>)
 */
export async function shareOrDownloadFile(params: {
  blob: Blob;
  fileName: string;
  title: string;
  text: string;
}): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const base64Data = await blobToBase64(params.blob);
    const saved = await Filesystem.writeFile({
      path: params.fileName,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title: params.title,
      text: params.text,
      url: saved.uri,
      dialogTitle: params.title,
    });
    return params.fileName;
  }

  // Mobile web / iPhone Home Screen PWA: prefer native iOS/Android Share Sheet when supported
  if (
    isMobileWebBrowser() &&
    typeof File !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function'
  ) {
    try {
      const file = new File([params.blob], params.fileName, {
        type: params.blob.type || 'application/octet-stream',
      });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: params.title,
          text: params.text,
          files: [file],
        });
        return params.fileName;
      }
    } catch (err) {
      // User dismissed share sheet intentionally — do not fall back to duplicate download
      if (err instanceof Error && err.name === 'AbortError') {
        return params.fileName;
      }
      // Otherwise fall through gracefully to standard browser download
    }
  }

  const url = URL.createObjectURL(params.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = params.fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return params.fileName;
}
