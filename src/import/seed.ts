import { z } from 'zod'
import { monthKey, monthLabel } from '@/domain/months'
import { despesaRow, knownPeople, receitaRow } from './normalize'
import type { ImportMonth } from './types'

const money = z.union([z.number(), z.string()]).nullable().optional()

const seedSchema = z.object({
  months: z
    .array(
      z.object({
        ano: z.number().int().min(2000).max(2100),
        mes: z.number().int().min(1).max(12),
        rotulo: z.string().optional(),
        receitas: z
          .array(
            z.object({
              descricao: z.string(),
              valor: money,
              status: z.string(),
              pessoa: z.string().nullable().optional(),
            }),
          )
          .default([]),
        despesas: z
          .array(
            z.object({
              descricao: z.string(),
              valor: money,
              status: z.string(),
              vencimento: z.string().nullable().optional(),
            }),
          )
          .default([]),
      }),
    )
    .min(1),
})

export function isSeedJson(raw: unknown): boolean {
  return seedSchema.safeParse(raw).success
}

const toNumber = (v: number | string | null | undefined): number | null => {
  if (v == null || v === '') return null
  const n = typeof v === 'number' ? v : Number(String(v).replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

const DONE = /^(recebido|pago|concluido|concluído|ok|✔)$/i

/** Lê o seed_dados.json (formato extraído da planilha) */
export function parseSeed(raw: unknown, existingPeople: string[] = []): ImportMonth[] {
  const data = seedSchema.parse(raw)
  const known = knownPeople(
    data.months.flatMap((m) => m.receitas.map((r) => r.descricao)),
    existingPeople,
  )
  return data.months
    .map((m) => {
      const month = monthKey(m.ano, m.mes)
      return {
        month,
        label: monthLabel(month),
        receitas: m.receitas.map((r) =>
          receitaRow(
            r.descricao.trim(),
            toNumber(r.valor),
            DONE.test(r.status.trim()),
            known,
            // se o seed já traz a pessoa (mesmo null), ela vale
            'pessoa' in r ? (r.pessoa?.trim() || null) : undefined,
          ),
        ),
        despesas: m.despesas.map((d) =>
          despesaRow(d.descricao.trim(), toNumber(d.valor), DONE.test(d.status.trim()), d.vencimento ?? null),
        ),
      }
    })
    .sort((a, b) => a.month.localeCompare(b.month))
}
