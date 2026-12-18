/**
 * Backup completo em JSON (tudo o que está no banco), para guardar fora do app
 * e restaurar depois — inclusive em outra conta.
 */
import { z } from 'zod'
import type { Account, Entry, Person, Series } from '@/domain/types'

export const BACKUP_FORMAT = 'financeme-backup'
/** backups feitos quando o app ainda se chamava Caixa: continuam valendo */
const LEGACY_FORMATS = ['caixa-backup'] as const
export const BACKUP_VERSION = 1

export interface BackupData {
  people: Person[]
  accounts: Account[]
  series: Series[]
  entries: Entry[]
}

export interface Backup {
  format: typeof BACKUP_FORMAT
  version: number
  exported_at: string
  app_version?: string
  data: BackupData
}

export function buildBackup(data: BackupData, appVersion?: string, now = new Date()): Backup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exported_at: now.toISOString(),
    app_version: appVersion,
    data,
  }
}

const month = z.string().regex(/^\d{4}-\d{2}-01$/)
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const money = z.number().finite()
const optStr = z.string().optional()

const personSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  color: z.string(),
  phone: z.string().nullable().default(null),
  archived: z.boolean().default(false),
  created_at: optStr,
  updated_at: optStr,
})

const accountSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(['cartao', 'emprestimo', 'outro']),
  due_day: z.number().int().min(1).max(31).nullable().default(null),
  color: z.string(),
  archived: z.boolean().default(false),
  created_at: optStr,
  updated_at: optStr,
})

const seriesSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['parcelamento', 'recorrente']),
  type: z.enum(['receita', 'despesa']),
  description: z.string(),
  person_id: z.string().nullable().default(null),
  account_id: z.string().nullable().default(null),
  amount: money.nullable().default(null),
  total_installments: z.number().int().nullable().default(null),
  start_month: month,
  end_month: month.nullable().default(null),
  created_at: optStr,
  updated_at: optStr,
})

const entrySchema = z.object({
  id: z.string().min(1),
  type: z.enum(['receita', 'despesa']),
  month,
  description: z.string(),
  person_id: z.string().nullable().default(null),
  account_id: z.string().nullable().default(null),
  amount: money.nullable().default(null),
  status: z.enum(['pendente', 'parcial', 'concluido']),
  settled_amount: money.default(0),
  settled_at: isoDate.nullable().default(null),
  due_date: isoDate.nullable().default(null),
  series_id: z.string().nullable().default(null),
  installment_no: z.number().int().nullable().default(null),
  installment_total: z.number().int().nullable().default(null),
  notes: z.string().nullable().default(null),
  sort_order: z.number().default(0),
  created_at: optStr,
  updated_at: optStr,
})

const backupSchema = z.object({
  format: z.enum([BACKUP_FORMAT, ...LEGACY_FORMATS]).transform(() => BACKUP_FORMAT),
  version: z.number().int(),
  exported_at: z.string(),
  app_version: z.string().optional(),
  data: z.object({
    people: z.array(personSchema).default([]),
    accounts: z.array(accountSchema).default([]),
    series: z.array(seriesSchema).default([]),
    entries: z.array(entrySchema).default([]),
  }),
})

export function isBackupJson(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false
  const f = (raw as { format?: unknown }).format
  return f === BACKUP_FORMAT || (LEGACY_FORMATS as readonly unknown[]).includes(f)
}

/** Valida o arquivo. Lança um erro com mensagem amigável se algo estiver errado. */
export function parseBackup(raw: unknown): Backup {
  const res = backupSchema.safeParse(raw)
  if (!res.success) {
    const issue = res.error.issues[0]
    throw new Error(`Backup inválido (${issue.path.join('.') || 'arquivo'}: ${issue.message}).`)
  }
  if (res.data.version > BACKUP_VERSION) {
    throw new Error('Este backup foi feito por uma versão mais nova do app. Atualize o app e tente de novo.')
  }
  const b = res.data as Backup
  // referências quebradas viram null (ex.: pessoa apagada antes do backup)
  const people = new Set(b.data.people.map((p) => p.id))
  const accounts = new Set(b.data.accounts.map((a) => a.id))
  const series = new Set(b.data.series.map((s) => s.id))
  b.data.entries = b.data.entries.map((e) => ({
    ...e,
    person_id: e.person_id && people.has(e.person_id) ? e.person_id : null,
    account_id: e.account_id && accounts.has(e.account_id) ? e.account_id : null,
    series_id: e.series_id && series.has(e.series_id) ? e.series_id : null,
  }))
  return b
}

export function backupStats(b: Backup) {
  const months = new Set(b.data.entries.map((e) => e.month))
  return {
    people: b.data.people.length,
    accounts: b.data.accounts.length,
    series: b.data.series.length,
    entries: b.data.entries.length,
    months: months.size,
  }
}

/** Nome de arquivo com data: financeme-backup-2026-12-17.json */
export function exportFileName(kind: 'backup' | 'planilha', now = new Date()): string {
  const d = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return kind === 'backup' ? `financeme-backup-${d}.json` : `financeme-planilha-${d}.xlsx`
}

// ── lembrete de backup
const LAST_BACKUP_KEY = 'financeme:last-backup'
const LEGACY_LAST_BACKUP_KEY = 'caixa:last-backup'
export const BACKUP_REMINDER_DAYS = 30

export function getLastBackup(): Date | null {
  try {
    const v = localStorage.getItem(LAST_BACKUP_KEY) ?? localStorage.getItem(LEGACY_LAST_BACKUP_KEY)
    const d = v ? new Date(v) : null
    return d && !Number.isNaN(d.getTime()) ? d : null
  } catch {
    return null
  }
}

export function markBackupDone(now = new Date()) {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, now.toISOString())
  } catch {
    /* modo privado: ignora */
  }
}

export function backupOverdue(last: Date | null, now = new Date()): boolean {
  if (!last) return true
  return now.getTime() - last.getTime() > BACKUP_REMINDER_DAYS * 86_400_000
}

/** Baixa um arquivo gerado no navegador */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
