import { Product } from '../types';

/**
 * Data Sanitization & Integrity Utility for RR Paper Envelope Flow
 * Enforces business rules:
 * 1. Inventory quantities must be whole numbers (integers).
 * 2. Envelope manufacturing quantities must align to 100 / 500 unit batch increments.
 * 3. Prevents fractional or erratic values (e.g. 5664, 1836) resulting from ratio proration.
 */

export interface SyncEvent {
  id: string;
  timestamp: string;
  collectionKey: string;
  payloadSize: number; // approximate bytes
  itemCount: number;
  status: 'SUCCESS' | 'ERROR';
  sanitizedCount: number;
  errorMessage?: string;
}

// In-memory ring buffer for the last 10 successful syncs and error logs
const MAX_SYNC_HISTORY = 10;
const successfulSyncHistory: SyncEvent[] = [];
const errorSyncHistory: SyncEvent[] = [];

/**
 * Sanitizes an individual inventory quantity according to 100/500 increment business logic.
 * If the number is not divisible by 100 or 500, it snaps to the nearest valid multiple of 100 or 500.
 */
export function sanitizeInventoryQuantity(val: any, preferredStep: 100 | 500 = 100): number {
  if (val === null || val === undefined || val === '') return 0;
  const num = Number(val);
  if (isNaN(num) || !isFinite(num) || num <= 0) return 0;

  // 1. Force integer (no fractions or floats)
  const whole = Math.round(num);

  // 2. Check if already properly aligned to 500 or 100
  if (whole % 500 === 0 || whole % 100 === 0) {
    return whole;
  }

  // 3. Round to nearest multiple based on preferredStep or magnitude
  // If the number is large (> 500) and closer to a 500 block, round to nearest 500; otherwise nearest 100
  if (preferredStep === 500) {
    return Math.max(0, Math.round(whole / 500) * 500);
  }

  return Math.max(0, Math.round(whole / 100) * 100);
}

/**
 * Validates and sanitizes a Product object's stock quantities.
 */
export function sanitizeProduct(p: Product, snapToBatch: boolean = false): { product: Product; modified: boolean } {
  let modified = false;

  const sanitizeField = (current: number | undefined, preferredStep: 100 | 500 = 100): number | undefined => {
    if (current === undefined) return undefined;
    let sanitized: number;
    if (snapToBatch) {
      sanitized = sanitizeInventoryQuantity(current, preferredStep);
    } else {
      const num = Number(current);
      sanitized = (isNaN(num) || !isFinite(num) || num <= 0) ? 0 : Math.round(num);
    }
    if (sanitized !== current) {
      modified = true;
      return sanitized;
    }
    return current;
  };

  // Disentangle normal envelopes that were mistakenly marked as stickers
  let cleanCategory = p.category;
  let cleanIsSpecial = p.isSpecialProduct;
  const isActuallySticker = (p.name && p.name.toLowerCase().includes('sticker')) || (p.id && p.id.includes('STICKER'));
  
  if (!isActuallySticker && p.category === 'Sticker') {
    cleanCategory = (p.name && p.name.toLowerCase().includes('kraft')) ? 'Kraft Envelope' : 'White Envelope';
    modified = true;
  }
  if (!isActuallySticker && p.isSpecialProduct) {
    cleanIsSpecial = false;
    modified = true;
  }

  const sanitizedProduct: Product = {
    ...p,
    category: cleanCategory,
    isSpecialProduct: cleanIsSpecial,
    current_stock_factory: sanitizeField(p.current_stock_factory, 100) ?? 0,
    current_stock_factory_inhouse: sanitizeField(p.current_stock_factory_inhouse, 100),
    current_stock_factory_outside: sanitizeField(p.current_stock_factory_outside, 100),
    current_stock_sticker_received: sanitizeField(p.current_stock_sticker_received, 100),
    current_stock_sticker_inhouse: sanitizeField(p.current_stock_sticker_inhouse, 100),
    current_stock_sticker_outside: sanitizeField(p.current_stock_sticker_outside, 100),
    current_stock_office: sanitizeField(p.current_stock_office, 100) ?? 0,
    current_stock_cut: sanitizeField(p.current_stock_cut, 100) ?? 0,
    current_stock_wip: sanitizeField(p.current_stock_wip, 100) ?? 0,
    current_stock_window_cut: sanitizeField(p.current_stock_window_cut, 100),
    current_stock_window_pasting: sanitizeField(p.current_stock_window_pasting, 100),
    current_stock_gumming_kamran: sanitizeField(p.current_stock_gumming_kamran, 100),
    current_stock_gumming_gopu: sanitizeField(p.current_stock_gumming_gopu, 100),
    current_stock_boxes: p.current_stock_boxes ? Math.max(0, Math.round(Number(p.current_stock_boxes) || 0)) : 0,
    boxCapacity: p.boxType === 'NONE' ? null : (p.boxCapacity ? Math.max(1, Math.round(Number(p.boxCapacity) || 0)) : null),
  };

  return { product: sanitizedProduct, modified };
}

/**
 * Intercepts any collection payload destined for localStorage or Firestore,
 * ensuring all numbers conform to whole integers and 100/500 business logic.
 */
export function sanitizePayload(collectionKey: string, payload: any): { sanitizedData: any; changesCount: number } {
  let changesCount = 0;

  if (!payload) return { sanitizedData: payload, changesCount: 0 };

  // 1. Products collection
  if (collectionKey.includes('products') && Array.isArray(payload)) {
    const sanitizedList = payload.map((item: any) => {
      const { product, modified } = sanitizeProduct(item);
      if (modified) changesCount++;
      return product;
    });
    return { sanitizedData: sanitizedList, changesCount };
  }

  // 2. Production Entries / Distribution / Finishing
  if (collectionKey.includes('production') && Array.isArray(payload)) {
    const sanitizedList = payload.map((entry: any) => {
      if (entry && typeof entry.quantity === 'number') {
        const sanitizedQty = sanitizeInventoryQuantity(entry.quantity, 100);
        if (sanitizedQty !== entry.quantity) {
          changesCount++;
          return { ...entry, quantity: sanitizedQty };
        }
      }
      return entry;
    });
    return { sanitizedData: sanitizedList, changesCount };
  }

  // 3. Cutting Orders
  if (collectionKey.includes('cutting_orders') && Array.isArray(payload)) {
    const sanitizedList = payload.map((order: any) => {
      let orderChanged = false;
      const sanitizedOutputs = (order.outputs || []).map((out: any) => {
        const planned = sanitizeInventoryQuantity(out.plannedQuantity, 100);
        const completed = out.completedQuantity !== undefined ? sanitizeInventoryQuantity(out.completedQuantity, 100) : undefined;
        if (planned !== out.plannedQuantity || completed !== out.completedQuantity) {
          orderChanged = true;
          return { ...out, plannedQuantity: planned, completedQuantity: completed };
        }
        return out;
      });

      if (orderChanged) {
        changesCount++;
        return { ...order, outputs: sanitizedOutputs };
      }
      return order;
    });
    return { sanitizedData: sanitizedList, changesCount };
  }

  // 4. Transfers (Factory to Office)
  if (collectionKey.includes('transfers') && Array.isArray(payload)) {
    const sanitizedList = payload.map((trans: any) => {
      let transChanged = false;
      const sanitizedItems = (trans.items || []).map((item: any) => {
        const qty = sanitizeInventoryQuantity(item.quantity, 100);
        if (qty !== item.quantity) {
          transChanged = true;
          return { ...item, quantity: qty };
        }
        return item;
      });

      if (transChanged) {
        changesCount++;
        return { ...trans, items: sanitizedItems };
      }
      return trans;
    });
    return { sanitizedData: sanitizedList, changesCount };
  }

  // Default passthrough
  return { sanitizedData: payload, changesCount };
}

/**
 * Diagnostics & Sync Logger Helpers
 */
export function recordSyncSuccess(collectionKey: string, payload: any, sanitizedCount: number = 0) {
  try {
    const jsonStr = JSON.stringify(payload || '');
    const byteSize = new Blob([jsonStr]).size || jsonStr.length;
    const itemCount = Array.isArray(payload) ? payload.length : 1;

    const event: SyncEvent = {
      id: `SYNC-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      collectionKey,
      payloadSize: byteSize,
      itemCount,
      status: 'SUCCESS',
      sanitizedCount
    };

    successfulSyncHistory.unshift(event);
    if (successfulSyncHistory.length > MAX_SYNC_HISTORY) {
      successfulSyncHistory.pop();
    }

    if (typeof window !== 'undefined' && window.sessionStorage) {
      sessionStorage.setItem('last_successful_syncs', JSON.stringify(successfulSyncHistory));
    }
  } catch (err) {
    console.warn('Diagnostics recordSyncSuccess failed:', err);
  }
}

export function recordSyncError(collectionKey: string, error: any, payload?: any) {
  try {
    const jsonStr = payload ? JSON.stringify(payload) : '';
    const byteSize = jsonStr ? (new Blob([jsonStr]).size || jsonStr.length) : 0;
    const itemCount = Array.isArray(payload) ? payload.length : 0;

    const event: SyncEvent = {
      id: `ERR-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      collectionKey,
      payloadSize: byteSize,
      itemCount,
      status: 'ERROR',
      sanitizedCount: 0,
      errorMessage: error?.message || String(error || 'Unknown sync error')
    };

    errorSyncHistory.unshift(event);
    if (errorSyncHistory.length > MAX_SYNC_HISTORY) {
      errorSyncHistory.pop();
    }

    if (typeof window !== 'undefined' && window.sessionStorage) {
      sessionStorage.setItem('last_sync_errors', JSON.stringify(errorSyncHistory));
    }
  } catch (err) {
    console.warn('Diagnostics recordSyncError failed:', err);
  }
}

export function getSyncDiagnostics(): {
  successfulSyncs: SyncEvent[];
  syncErrors: SyncEvent[];
} {
  // If in-memory is empty (e.g. page refresh), attempt recovery from sessionStorage
  if (successfulSyncHistory.length === 0 && typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const stored = sessionStorage.getItem('last_successful_syncs');
      if (stored) {
        const parsed = JSON.parse(stored);
        successfulSyncHistory.push(...parsed.slice(0, MAX_SYNC_HISTORY));
      }
    } catch {}
  }

  if (errorSyncHistory.length === 0 && typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const storedErr = sessionStorage.getItem('last_sync_errors');
      if (storedErr) {
        const parsedErr = JSON.parse(storedErr);
        errorSyncHistory.push(...parsedErr.slice(0, MAX_SYNC_HISTORY));
      }
    } catch {}
  }

  return {
    successfulSyncs: [...successfulSyncHistory],
    syncErrors: [...errorSyncHistory]
  };
}
