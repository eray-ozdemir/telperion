import { downloadBlob } from './download-blob';

/** How a file leaves the page */
export type FileDeliveryMethod = 'share' | 'download';

/** What became of a sent file; `dismissed` when the share sheet was closed without sharing */
export type FileDeliveryResult = 'shared' | 'dismissed' | 'downloaded';

/** The way a file can leave the page in this browser */
export interface FileDelivery {
  /** Known before sending, e.g. for the button's label */
  method: FileDeliveryMethod;
  /** Opens the share sheet or downloads the file. Call it right in the handler of a click */
  send(): Promise<FileDeliveryResult>;
}

/** Older browsers and insecure pages lack the API, although the DOM types say it is always there */
function canShare(data: ShareData): boolean {
  const { navigator }: { navigator?: Partial<Navigator> } = globalThis;

  return navigator?.canShare?.(data) ?? false;
}

function dismissedOrThrow(error: unknown): 'dismissed' {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return 'dismissed';
  }

  throw error;
}

/**
 * Hands a file to the visitor: through the device's share sheet where the browser can share it (the Web Share API),
 * else as a download (`downloadBlob`).
 *
 * The share sheet opens only right after a click or a tap, so have the file ready before it, and call `send()` in the
 * handler without awaiting anything first. Otherwise it rejects with a `NotAllowedError`.
 *
 * Closing the share sheet is no failure: `send()` resolves with `'dismissed'`. It rejects with any other error of the
 * browser. A download gives no sign of its end, so `'downloaded'` says that it was started.
 *
 * Some desktop browsers share files too. To offer a download there as well, call `downloadBlob` from a second button.
 *
 * ```ts
 * import { fileDelivery } from '@telperion/dom-utils/file/file-delivery';
 *
 * const delivery = fileDelivery(new File([blob], 'invoice.pdf', { type: 'application/pdf' }));
 *
 * button.textContent = { share: 'Share', download: 'Download' }[delivery.method];
 * button.addEventListener('click', () => delivery.send());
 * ```
 *
 * @param file The file; whether it can be shared depends on its type too
 */
export function fileDelivery(file: File): FileDelivery {
  const data: ShareData = { files: [file] };
  const deliveries: Record<FileDeliveryMethod, FileDelivery> = {
    share: {
      method: 'share',
      send: async () => navigator.share(data).then(() => 'shared' as const, dismissedOrThrow),
    },
    download: {
      method: 'download',
      send: async () => {
        downloadBlob(file, file.name);

        return 'downloaded';
      },
    },
  };

  return deliveries[canShare(data) ? 'share' : 'download'];
}
