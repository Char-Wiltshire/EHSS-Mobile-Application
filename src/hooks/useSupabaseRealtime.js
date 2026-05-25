// ============================================================
// src/hooks/useSupabaseRealtime.js
//
// Subscribes to Supabase Postgres changes for a given table.
// Automatically cleans up the channel on unmount or when
// table / filter / enabled changes.
//
// PREREQUISITES (one-time Supabase setup per table):
//   Dashboard → Database → Replication → toggle on each table
//   you want live events from (e.g. qr_codes).
//
// Usage:
//   useSupabaseRealtime({
//     table:    'qr_codes',
//     filter:   `id=eq.${qrId}`,   // optional row-level filter
//     enabled:  modalVisible && isValid,
//     onUpdate: (newRow, oldRow) => { ... },
//     onDelete: (oldRow)         => { ... },
//   });
// ============================================================

import { useEffect, useRef } from 'react';
import { supabase } from '../data/supabase';

/**
 * @param {object}   opts
 * @param {string}   opts.table      - Table to subscribe to.
 * @param {string}   [opts.filter]   - Supabase PostgREST filter, e.g. 'id=eq.123'.
 * @param {function} [opts.onInsert] - Called with (newRow).
 * @param {function} [opts.onUpdate] - Called with (newRow, oldRow).
 * @param {function} [opts.onDelete] - Called with (oldRow).
 * @param {boolean}  [opts.enabled]  - Defaults to true.
 */
export const useSupabaseRealtime = ({
  table,
  filter,
  onInsert,
  onUpdate,
  onDelete,
  enabled = true,
}) => {
  const channelRef  = useRef(null);

  // Handler refs — always points to the latest callbacks
  // without triggering a channel rebuild on every render.
  const onInsertRef = useRef(onInsert);
  const onUpdateRef = useRef(onUpdate);
  const onDeleteRef = useRef(onDelete);

  useEffect(() => { onInsertRef.current = onInsert; });
  useEffect(() => { onUpdateRef.current = onUpdate; });
  useEffect(() => { onDeleteRef.current = onDelete; });

  useEffect(() => {
    if (!enabled || !table) return;

    // Unique channel name prevents collisions when multiple components
    // subscribe to the same table simultaneously.
    const channelName = `rt_${table}_${filter ?? 'all'}_${Date.now()}`;

    const changeConfig = {
      event:  '*',
      schema: 'public',
      table,
      ...(filter ? { filter } : {}),
    };

    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', changeConfig, (payload) => {
        switch (payload.eventType) {
          case 'INSERT':
            onInsertRef.current?.(payload.new);
            break;
          case 'UPDATE':
            onUpdateRef.current?.(payload.new, payload.old);
            break;
          case 'DELETE':
            onDeleteRef.current?.(payload.old);
            break;
          default:
            break;
        }
      })
      .subscribe((status) => {
        // Surface subscription errors during development only.
        if (__DEV__ && status !== 'SUBSCRIBED') {
          console.warn(`[useSupabaseRealtime] ${table} — status: ${status}`);
        }
      });

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [table, filter, enabled]);
  // Handler functions are NOT in deps — accessed via refs above.
};