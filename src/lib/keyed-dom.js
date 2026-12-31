(function initKeyedDom(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NezhaKeyed = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function createKeyedDom() {
  'use strict';

  /**
   * Reconcile already-created DOM nodes by stable key.
   * Unchanged lists perform zero DOM writes; only inserted, removed or moved
   * records touch the live document.
   */
  function reconcileKeyed(container, keys, records, createRecord, onRemove) {
    const wanted = new Set(keys);
    let removed = 0;
    let inserted = 0;
    let moved = 0;

    for (const [key, record] of records) {
      if (wanted.has(key)) continue;
      if (record.node && record.node.parentNode === container) container.removeChild(record.node);
      if (typeof record.dispose === 'function') {
        try { record.dispose(); } catch (_) {}
      }
      records.delete(key);
      if (typeof onRemove === 'function') {
        try { onRemove(record, key); } catch (_) {}
      }
      removed += 1;
    }

    let cursor = container.firstElementChild || null;
    for (const key of keys) {
      let record = records.get(key);
      let created = false;
      if (!record) {
        record = createRecord(key);
        record.key = key;
        records.set(key, record);
        created = true;
        inserted += 1;
      }
      const node = record.node;
      if (node !== cursor) {
        container.insertBefore(node, cursor);
        if (!created && cursor) moved += 1;
      }
      cursor = node.nextElementSibling || null;
    }
    return { removed, inserted, moved, size: records.size };
  }

  return { reconcileKeyed };
});
