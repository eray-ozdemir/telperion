import { afterEach, describe, expect, it, vi } from 'vitest';

import { downloadBlob } from './download-blob';
import { fileDelivery } from './file-delivery';

vi.mock('./download-blob');

describe('fileDelivery', () => {
  const file = new File(['%PDF'], 'invoice.pdf', { type: 'application/pdf' });

  function stubNavigator({ canShare = () => true, share = async () => undefined }: Partial<Pick<Navigator, 'canShare' | 'share'>> = {}) {
    const navigator = { canShare: vi.fn(canShare), share: vi.fn(share) };

    vi.stubGlobal('navigator', navigator);

    return navigator;
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('shares the file where the browser can', async () => {
    const { canShare, share } = stubNavigator();
    const { method, send } = fileDelivery(file);

    expect(method).toBe('share');
    expect(canShare).toHaveBeenCalledWith({ files: [file] });
    expect(share).not.toHaveBeenCalled();
    await expect(send()).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({ files: [file] });
    expect(downloadBlob).not.toHaveBeenCalled();
  });

  it('opens the share sheet at once, while the click still counts', () => {
    const { share } = stubNavigator();

    void fileDelivery(file).send();

    expect(share).toHaveBeenCalledOnce();
  });

  it('takes a closed share sheet for no failure', async () => {
    stubNavigator({ share: () => Promise.reject(new DOMException('Share canceled', 'AbortError')) });

    await expect(fileDelivery(file).send()).resolves.toBe('dismissed');
  });

  it.each([new DOMException('No user gesture', 'NotAllowedError'), new TypeError('Not shareable')])('rejects with any other error (%s)', async error => {
    stubNavigator({ share: () => Promise.reject(error) });

    await expect(fileDelivery(file).send()).rejects.toBe(error);
  });

  it.each([
    ['cannot share this file', () => void stubNavigator({ canShare: () => false })],
    ['has no Web Share API', () => vi.stubGlobal('navigator', {})],
    ['is no browser at all', () => vi.stubGlobal('navigator', undefined)],
  ])('downloads the file where the browser %s', async (_, stub) => {
    stub();

    const { method, send } = fileDelivery(file);

    expect(method).toBe('download');
    expect(downloadBlob).not.toHaveBeenCalled();
    await expect(send()).resolves.toBe('downloaded');
    expect(downloadBlob).toHaveBeenCalledWith(file, 'invoice.pdf');
  });
});
