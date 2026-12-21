/**
 * Couche de données « hors ligne d'abord ».
 *
 * - Toutes les données de l'entreprise sont gardées en mémoire + dans le localStorage :
 *   l'application fonctionne sans réseau.
 * - Chaque écriture est appliquée immédiatement en local, puis mise dans une file d'attente
 *   (« outbox ») envoyée à Supabase dès que le réseau revient (mode Supabase uniquement).
 * - Sans variables VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY, l'application tourne en
 *   mode démo : données d'exemple stockées uniquement sur l'appareil.
 */
import { createClient } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { TABLES, type TableName, type Tables } from './types'
import { buildSeed } from './seed'

type DB = { [K in TableName]: Tables[K][] }
type Op = { op_id: string; table: TableName; kind: 'insert' | 'update' | 'delete'; id: string; row?: unknown; at: string }

const DB_KEY = 'dt:db:v2'
const OUTBOX_KEY = 'dt:outbox:v1'
const SYNC_KEY = 'dt:lastsync:v1'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const supabase = SUPABASE_URL && SUPABASE_KEY ? createClient(SUPABASE_URL, SUPABASE_KEY) : null
export const isDemo = !supabase

export const uid = () => crypto.randomUUID()
export const nowIso = () => new Date().toISOString()

function emptyDb(): DB {
  return Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as DB
}

function loadDb(): DB {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) return { ...emptyDb(), ...JSON.parse(raw) }
  } catch {
    /* stockage corrompu : on repart de zéro */
  }
  return isDemo ? buildSeed() : emptyDb()
}

let db: DB = loadDb()
let outbox: Op[] = JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]')
let status = {
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  syncing: false,
  pending: outbox.length,
  lastSync: localStorage.getItem(SYNC_KEY),
  error: '' as string,
}

const listeners = new Set<() => void>()
function emit() {
  listeners.forEach((l) => l())
}
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

let persistTimer: number | undefined
function persist() {
  window.clearTimeout(persistTimer)
  persistTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db))
    } catch (e) {
      status = { ...status, error: 'Stockage local plein : ' + String(e) }
      emit()
    }
  }, 150)
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox))
}

function enqueue(op: Omit<Op, 'op_id' | 'at'>) {
  if (isDemo) return
  // une seule opération en attente par ligne : la dernière gagne, mais une ligne encore jamais
  // envoyée reste une création (sinon la mise à jour viserait une ligne absente du serveur)
  const prev = outbox.find((o) => o.table === op.table && o.id === op.id)
  if (prev?.kind === 'insert' && op.kind === 'update') op = { ...op, kind: 'insert' }
  if (prev?.kind === 'insert' && op.kind === 'delete') {
    outbox = outbox.filter((o) => o !== prev)
    status = { ...status, pending: outbox.length }
    return
  }
  outbox = outbox.filter((o) => !(o.table === op.table && o.id === op.id))
  outbox.push({ ...op, op_id: uid(), at: nowIso() })
  status = { ...status, pending: outbox.length }
  void flush()
}

/* ------------------------------------------------------------------ lecture */

export function all<T extends TableName>(table: T): Tables[T][] {
  return db[table]
}
export function byId<T extends TableName>(table: T, id: string | null | undefined): Tables[T] | undefined {
  if (!id) return undefined
  return (db[table] as Tables[T][]).find((r) => r.id === id)
}

/** Hook React : renvoie la table et se met à jour à chaque modification. */
export function useTable<T extends TableName>(table: T): Tables[T][] {
  return useSyncExternalStore(subscribe, () => db[table])
}
export function useSyncStatus() {
  return useSyncExternalStore(subscribe, () => status)
}

/* ---------------------------------------------------------------- écriture */

export function insert<T extends TableName>(table: T, row: Omit<Tables[T], 'id'> & { id?: string }): Tables[T] {
  const full = { ...row, id: row.id ?? uid() } as Tables[T]
  db = { ...db, [table]: [...db[table], full] }
  persist()
  enqueue({ table, kind: 'insert', id: full.id, row: full })
  emit()
  return full
}

export function update<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>): Tables[T] | undefined {
  let updated: Tables[T] | undefined
  const rows = (db[table] as Tables[T][]).map((r) => {
    if (r.id !== id) return r
    updated = { ...r, ...patch }
    return updated
  })
  if (!updated) return undefined
  db = { ...db, [table]: rows }
  persist()
  enqueue({ table, kind: 'update', id, row: updated })
  emit()
  return updated
}

/** Mise à jour sur l'appareil seulement : pour les valeurs que le serveur recalcule lui-même
 *  (ex. encours client, tenu par des déclencheurs PostgreSQL). En démo, c'est la seule source. */
export function updateLocal<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>) {
  db = { ...db, [table]: (db[table] as Tables[T][]).map((r) => (r.id === id ? { ...r, ...patch } : r)) }
  persist()
  emit()
}

export function remove(table: TableName, id: string) {
  db = { ...db, [table]: (db[table] as { id: string }[]).filter((r) => r.id !== id) }
  persist()
  enqueue({ table, kind: 'delete', id })
  emit()
}

/** Mode démo : remet les données d'exemple. */
export function resetDemo() {
  db = buildSeed()
  outbox = []
  localStorage.setItem(DB_KEY, JSON.stringify(db))
  localStorage.setItem(OUTBOX_KEY, '[]')
  emit()
}

/* --------------------------------------------------------- synchronisation */

async function uploadDataUrl(path: string, dataUrl: string): Promise<string> {
  if (!supabase || !dataUrl.startsWith('data:')) return dataUrl
  const blob = await (await fetch(dataUrl)).blob()
  const { error } = await supabase.storage.from('media').upload(path, blob, { upsert: true, contentType: blob.type })
  if (error) throw error
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl
}

/** Envoie la file d'attente à Supabase. S'arrête à la première erreur réseau. */
export async function flush() {
  if (!supabase || status.syncing || !navigator.onLine || outbox.length === 0) return
  status = { ...status, syncing: true, error: '' }
  emit()
  try {
    while (outbox.length) {
      const op = outbox[0]
      if (op.kind === 'delete') {
        const { error } = await supabase.from(op.table).delete().eq('id', op.id)
        if (error) throw error
      } else {
        const row = { ...(op.row as Record<string, unknown>) }
        // les photos et signatures partent dans le stockage de fichiers, pas dans la base
        for (const field of ['data', 'signature', 'photo'] as const) {
          const v = row[field]
          if (typeof v === 'string' && v.startsWith('data:')) {
            row[field] = await uploadDataUrl(`${row.company_id}/${op.table}/${op.id}-${field}.jpg`, v)
          }
        }
        // création : upsert (rejouable sans doublon) ; modification : update simple, pour que les
        // règles d'accès « modification seule » (ex. annulation par l'auteur) s'appliquent
        const { error } = op.kind === 'insert'
          ? await supabase.from(op.table).upsert(row)
          : await supabase.from(op.table).update(row).eq('id', op.id)
        if (error) throw error
      }
      outbox = outbox.slice(1)
      status = { ...status, pending: outbox.length }
      localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox))
      emit()
    }
    status = { ...status, lastSync: nowIso() }
    localStorage.setItem(SYNC_KEY, status.lastSync!)
  } catch (e) {
    status = { ...status, error: e instanceof Error ? e.message : String(e) }
  } finally {
    status = { ...status, syncing: false }
    emit()
  }
}

/** Recharge toutes les données visibles par l'utilisateur (les règles RLS filtrent côté serveur). */
export async function pull() {
  if (!supabase || !navigator.onLine) return
  await flush()
  status = { ...status, syncing: true }
  emit()
  try {
    const fresh = emptyDb()
    for (const t of TABLES) {
      const { data, error } = await supabase.from(t).select('*')
      if (error) throw error
      ;(fresh as Record<string, unknown[]>)[t] = data ?? []
    }
    // on ré-applique ce qui n'est pas encore parti
    for (const op of outbox) {
      const rows = (fresh[op.table] as { id: string }[]).filter((r) => r.id !== op.id)
      ;(fresh as Record<string, unknown[]>)[op.table] = op.kind === 'delete' ? rows : [...rows, op.row]
    }
    db = fresh
    persist()
    status = { ...status, lastSync: nowIso(), error: '' }
    localStorage.setItem(SYNC_KEY, status.lastSync!)
  } catch (e) {
    status = { ...status, error: e instanceof Error ? e.message : String(e) }
  } finally {
    status = { ...status, syncing: false }
    emit()
  }
}

export function clearLocalData() {
  db = emptyDb()
  outbox = []
  localStorage.removeItem(DB_KEY)
  localStorage.removeItem(OUTBOX_KEY)
  emit()
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    status = { ...status, online: true }
    emit()
    void flush()
  })
  window.addEventListener('offline', () => {
    status = { ...status, online: false }
    emit()
  })
}
