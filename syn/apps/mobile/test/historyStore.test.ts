import { beforeEach, describe, expect, it, vi } from 'vitest';

const storage = vi.hoisted(() => {
  const values = new Map<string, string>();
  return {
    values,
    getItem: vi.fn(async (key: string) => values.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => { values.set(key, value); }),
    removeItem: vi.fn(async (key: string) => { values.delete(key); }),
  };
});
vi.mock('@react-native-async-storage/async-storage', () => ({ default: storage }));

import { clearHistory, historyEnabled, listHistory, readHistorySnapshot, rememberBarcode, setHistoryEnabled } from '../src/scan/historyStore';

const scan = { gtin14: '05901234123457', scannedAt: '2026-12-09T10:00:00.000Z' };

beforeEach(() => {
  storage.values.clear();
  vi.clearAllMocks();
});

describe('opt-in barcode history', () => {
  it('does not persist scans without consent', async () => {
    await rememberBarcode(scan);
    expect(await historyEnabled()).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(await listHistory()).toEqual([]);
  });

  it('restores the full GTIN after a module restart and stores only barcode and time', async () => {
    await setHistoryEnabled(true);
    const entry = { ...scan, verdict: 'old result', label: 'private text' };
    await rememberBarcode(entry);
    vi.resetModules();
    const restarted = await import('../src/scan/historyStore');
    expect(await restarted.listHistory()).toEqual([scan]);
    expect([...storage.values.values()]).toContain(JSON.stringify([scan]));
  });

  it('filters an invalid check digit and deduplicates concurrent scans', async () => {
    await setHistoryEnabled(true);
    const newer = { ...scan, scannedAt: '2026-12-09T11:00:00.000Z' };
    await Promise.all([rememberBarcode(newer), rememberBarcode(scan), rememberBarcode({ ...scan, gtin14: '05901234123458' })]);
    expect(await listHistory()).toEqual([newer]);
  });

  it('clears saved scans while retaining consent', async () => {
    await setHistoryEnabled(true);
    await rememberBarcode(scan);
    await clearHistory();
    expect(await listHistory()).toEqual([]);
    expect(await historyEnabled()).toBe(true);
  });

  it('disables and removes data before accepting another opt-in', async () => {
    await setHistoryEnabled(true);
    await rememberBarcode(scan);
    await setHistoryEnabled(false);
    await rememberBarcode(scan);
    expect(storage.values.size).toBe(0);
    await setHistoryEnabled(true);
    expect(await listHistory()).toEqual([]);
  });

  it('keeps history hidden after partial deletion and retries removal on opt-in', async () => {
    await setHistoryEnabled(true);
    await rememberBarcode(scan);
    storage.removeItem.mockImplementationOnce(async (key) => { storage.values.delete(key); });
    storage.removeItem.mockRejectedValueOnce(new Error('write failed'));
    await expect(setHistoryEnabled(false)).rejects.toThrow('write failed');
    expect(await historyEnabled()).toBe(false);
    expect(await listHistory()).toEqual([]);
    await setHistoryEnabled(true);
    expect(await listHistory()).toEqual([]);
  });

  it('restores consent and saved rows together after a queued disable', async () => {
    await setHistoryEnabled(true);
    await rememberBarcode(scan);
    const before = readHistorySnapshot();
    const disable = setHistoryEnabled(false);
    const after = readHistorySnapshot();

    expect(await before).toEqual({ enabled: true, rows: [scan] });
    await disable;
    expect(await after).toEqual({ enabled: false, rows: [] });
  });

  it('can retry the same disable after consent was revoked but deletion failed', async () => {
    await setHistoryEnabled(true);
    await rememberBarcode(scan);
    storage.removeItem.mockImplementationOnce(async key => { storage.values.delete(key); });
    storage.removeItem.mockRejectedValueOnce(new Error('deletion failed'));
    await expect(setHistoryEnabled(false)).rejects.toThrow('deletion failed');
    expect(await readHistorySnapshot()).toEqual({ enabled: false, rows: [] });
    expect(storage.values.size).toBe(1);

    await setHistoryEnabled(false);
    expect(storage.values.size).toBe(0);
  });

  it('recovers the queue after a failed write', async () => {
    await setHistoryEnabled(true);
    storage.setItem.mockRejectedValueOnce(new Error('write failed'));
    await expect(rememberBarcode(scan)).rejects.toThrow('write failed');
    await rememberBarcode(scan);
    expect(await listHistory()).toEqual([scan]);
  });
});

const lookupGtin = vi.hoisted(() => vi.fn());
vi.mock('../src/data/repo', () => ({ repo: { demo: false, lookupGtin } }));

describe('re-evaluation from a saved barcode', () => {
  it('creates a new session and uses the current reference for the saved GTIN', async () => {
    const { startBarcode } = await import('../src/scan/session');
    const { listHistory, setHistoryEnabled } = await import('../src/scan/historyStore');
    const historical = { gtin: scan.gtin14, variants: [], alerts: [] };
    const current = {
      ...historical,
      alerts: [{
        authority: 'Test authority', country: 'IQ', product_text: 'Synthetic fixture',
        lot_text: '', lot_scope: 'all_batches', decision_date: null, source_url: 'https://example.invalid/alert',
      }],
    };
    lookupGtin.mockResolvedValueOnce(historical).mockResolvedValueOnce(current);
    await setHistoryEnabled(true);
    const initial = await startBarcode('ean13', '5901234123457');
    const [saved] = await listHistory();
    const rechecked = await startBarcode('unknown', saved.gtin14);

    expect(lookupGtin.mock.calls).toEqual([[scan.gtin14], [scan.gtin14]]);
    expect(rechecked.id).not.toBe(initial.id);
    expect(initial.reference).toEqual(historical);
    expect(rechecked.reference).toEqual(current);
    expect(await listHistory()).toEqual([expect.objectContaining({ gtin14: scan.gtin14 })]);
  });

  it('keeps the saved barcode available when lookup fails and retries the same GTIN', async () => {
    const { startBarcode } = await import('../src/scan/session');
    lookupGtin.mockRejectedValueOnce(new Error('network unavailable'))
      .mockResolvedValueOnce({ gtin: scan.gtin14, variants: [], alerts: [] });
    await setHistoryEnabled(true);
    await rememberBarcode(scan);

    await expect(startBarcode('unknown', scan.gtin14)).rejects.toThrow('network unavailable');
    const [saved] = await listHistory();
    expect(saved).toEqual(scan);
    expect((await startBarcode('unknown', saved.gtin14)).barcode?.gtin14).toBe(scan.gtin14);
    expect(lookupGtin.mock.calls).toEqual([[scan.gtin14], [scan.gtin14]]);
  });
});
