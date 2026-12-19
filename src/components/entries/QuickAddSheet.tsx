import { useMemo, useState, type ReactNode } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowDownLeft, ArrowUpRight, Check, Layers, Plus, Repeat, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Segmented } from '@/components/common/Segmented'
import { MoneyInput } from '@/components/money/MoneyInput'
import { useUI, type QuickAddOptions } from '@/app/ui'
import {
  useAccounts,
  useEntries,
  useInsertEntries,
  usePeople,
  useSaveAccount,
  useSavePerson,
  useUpdateEntriesBatch,
  useUpdateEntry,
} from '@/data/hooks'
import { descriptionSuggestions, mostUsed } from '@/domain/selectors'
import { amountChangePatch } from '@/domain/entryOps'
import { parseInstallment, planInstallments, planRecurring, stripInstallment, withInstallment } from '@/domain/installments'
import { accountKind, ACCOUNT_COLORS, derivePersonName, nameKey, PERSON_COLORS, pickColor } from '@/domain/naming'
import { formatBRL, splitAmount } from '@/domain/money'
import { addMonths, dateInMonth, monthDiff, monthFromParam, monthParam, monthShort } from '@/domain/months'
import type { Entry, EntryType, NewEntry } from '@/domain/types'
import { cn } from '@/lib/utils'
import { requiresDueDay } from '@/domain/bills'
import { useEntryActions } from './useEntryActions'

const schema = z
  .object({
    type: z.enum(['receita', 'despesa']),
    amount: z.number().positive('O valor precisa ser maior que zero').nullable(),
    personId: z.string().nullable(),
    accountId: z.string().nullable(),
    description: z.string().trim().max(120, 'Descrição muito longa'),
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Escolha o mês'),
    dueDate: z.string(),
    notes: z.string().max(500),
    mode: z.enum(['unico', 'parcelado', 'recorrente']),
    count: z.number().int().min(2, 'Mínimo de 2 parcelas').max(60, 'Máximo de 60 parcelas'),
    amountIsTotal: z.boolean(),
    endMonth: z.string(),
    applyToNext: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (!v.description && !v.personId && !v.accountId)
      ctx.addIssue({ code: 'custom', path: ['description'], message: 'Informe uma descrição' })
    if (v.mode === 'parcelado' && v.amount == null)
      ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Informe o valor para parcelar' })
    if (v.mode === 'recorrente' && v.endMonth && v.endMonth < v.month)
      ctx.addIssue({ code: 'custom', path: ['endMonth'], message: 'O mês final precisa ser depois do inicial' })
  })

type FormValues = z.infer<typeof schema>

export function QuickAddSheet() {
  const { quickAdd, closeQuickAdd } = useUI()
  return (
    <Drawer open={quickAdd.open} onOpenChange={(o) => !o && closeQuickAdd()} repositionInputs={false}>
      <DrawerContent className="data-[vaul-drawer-direction=bottom]:max-h-[94dvh]">
        {quickAdd.open && <QuickAddForm key={quickAdd.options.entry?.id ?? 'new'} options={quickAdd.options} onDone={closeQuickAdd} />}
      </DrawerContent>
    </Drawer>
  )
}

function defaults(options: QuickAddOptions, activeMonth: string): FormValues {
  const e = options.entry
  if (e) {
    return {
      type: e.type,
      amount: e.amount,
      personId: e.person_id,
      accountId: e.account_id,
      description: e.description,
      month: monthParam(e.month),
      dueDate: e.due_date ?? '',
      notes: e.notes ?? '',
      mode: 'unico',
      count: 3,
      amountIsTotal: true,
      endMonth: '',
      applyToNext: false,
    }
  }
  return {
    type: options.type ?? 'receita',
    amount: null,
    personId: options.personId ?? null,
    accountId: options.accountId ?? null,
    description: '',
    month: monthParam(options.month ?? activeMonth),
    dueDate: '',
    notes: '',
    mode: 'unico',
    count: 3,
    amountIsTotal: true,
    endMonth: '',
    applyToNext: false,
  }
}

function QuickAddForm({ options, onDone }: { options: QuickAddOptions; onDone: () => void }) {
  const { activeMonth, setActiveMonth } = useUI()
  const editing = options.entry ?? null
  const { data: entries = [] } = useEntries()
  const { data: people = [] } = usePeople()
  const { data: accounts = [] } = useAccounts()
  const insert = useInsertEntries()
  const update = useUpdateEntry()
  const updateBatch = useUpdateEntriesBatch()
  const savePerson = useSavePerson()
  const saveAccount = useSaveAccount()
  const actions = useEntryActions()
  const [showNotes, setShowNotes] = useState(!!editing?.notes)

  const {
    control,
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: defaults(options, activeMonth) })

  const [type, mode, amount, personId, accountId, count, amountIsTotal, month, endMonth] = useWatch({
    control,
    name: ['type', 'mode', 'amount', 'personId', 'accountId', 'count', 'amountIsTotal', 'month', 'endMonth'],
  })
  const income = type === 'receita'

  // chips: mais usados primeiro, depois o resto em ordem alfabética
  const chips = useMemo(() => {
    if (income) {
      const active = people.filter((p) => !p.archived)
      const top = mostUsed(entries, 'person_id', 50)
      return [...active]
        .sort((a, b) => {
          const ia = top.indexOf(a.id)
          const ib = top.indexOf(b.id)
          return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.name.localeCompare(b.name, 'pt-BR')
        })
        .map((p) => ({ id: p.id, name: p.name, color: p.color }))
    }
    const active = accounts.filter((a) => !a.archived)
    const top = mostUsed(entries, 'account_id', 50)
    return [...active]
      .sort((a, b) => {
        const ia = top.indexOf(a.id)
        const ib = top.indexOf(b.id)
        return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.name.localeCompare(b.name, 'pt-BR')
      })
      .map((a) => ({ id: a.id, name: a.name, color: a.color }))
  }, [income, people, accounts, entries])

  const selectedId = income ? personId : accountId
  const selectedAccount = !income && accountId ? accounts.find((a) => a.id === accountId) : undefined
  const dueRequired = !!selectedAccount && requiresDueDay(selectedAccount.kind) && !selectedAccount.due_day
  const suggestions = useMemo(
    () =>
      descriptionSuggestions(entries, {
        type,
        personId: income ? personId : null,
        accountId: income ? null : accountId,
      }),
    [entries, type, income, personId, accountId],
  )

  const [newName, setNewName] = useState<string | null>(null)
  const [showAllChips, setShowAllChips] = useState(false)
  const CHIP_LIMIT = 8
  const visibleChips =
    showAllChips || chips.length <= CHIP_LIMIT
      ? chips
      : [...chips.slice(0, CHIP_LIMIT), ...chips.slice(CHIP_LIMIT).filter((c) => c.id === selectedId)]
  const hiddenChips = chips.length - visibleChips.length

  function createChip() {
    const name = newName?.trim()
    if (!name) return
    const existing = (income ? people : accounts).find((x) => nameKey(x.name) === nameKey(name))
    if (existing) {
      select(existing.id)
      setNewName(null)
      return
    }
    const id = crypto.randomUUID()
    // não espera o servidor: o Firestore grava local na hora (funciona offline)
    if (income) {
      savePerson.mutate({ id, name, color: pickColor(PERSON_COLORS, people.length), archived: false, phone: null })
    } else {
      saveAccount.mutate({
        id,
        name,
        kind: accountKind(name),
        color: pickColor(ACCOUNT_COLORS, accounts.length),
        due_day: null,
        archived: false,
      })
    }
    select(id)
    setNewName(null)
  }

  function select(id: string | null) {
    if (income) setValue('personId', id, { shouldDirty: true })
    else {
      setValue('accountId', id, { shouldDirty: true })
      // vencimento padrão da conta
      const acc = accounts.find((a) => a.id === id)
      const m = monthFromParam(month)
      if (acc?.due_day && m) setValue('dueDate', dateInMonth(m, acc.due_day))
    }
  }

  const onSubmit = handleSubmit(async (v) => {
    const m = monthFromParam(v.month)!
    const person_id = v.type === 'receita' ? v.personId : null
    const account_id = v.type === 'despesa' ? v.accountId : null

    // cartão e empréstimo: vencimento obrigatório (do lançamento ou da conta)
    const debt = account_id ? accounts.find((a) => a.id === account_id) : undefined
    if (debt && requiresDueDay(debt.kind) && !debt.due_day && !v.dueDate) {
      setError('dueDate', { message: `Informe o vencimento ${debt.kind === 'cartao' ? 'do cartão' : 'do empréstimo'}` })
      return
    }
    // a conta ainda não tinha dia: aprende com este lançamento, para os próximos meses
    if (debt && !debt.due_day && v.dueDate) {
      saveAccount.mutate({ ...debt, due_day: Number(v.dueDate.slice(8, 10)) })
    }
    const fallbackName =
      (person_id && people.find((p) => p.id === person_id)?.name) ||
      (account_id && accounts.find((a) => a.id === account_id)?.name) ||
      ''
    const description = v.description.trim() || fallbackName
    const due_date = v.dueDate || null
    const notes = v.notes.trim() || null

    // ── edição ──
    if (editing) {
      const patch: Partial<Entry> = {
        type: v.type,
        month: m,
        description,
        person_id,
        account_id,
        due_date,
        notes,
        ...amountChangePatch(editing, v.amount),
      }
      const inst = parseInstallment(description)
      patch.installment_no = inst?.no ?? editing.installment_no
      patch.installment_total = inst?.total ?? editing.installment_total
      update.mutate({ id: editing.id, patch })

      if (v.applyToNext && editing.series_id) {
        const base = stripInstallment(description)
        const later = entries.filter((e) => e.series_id === editing.series_id && e.month > editing.month)
        updateBatch.mutate(
          later.map((e) => ({
            id: e.id,
            patch: {
              person_id,
              account_id,
              notes,
              description:
                e.installment_no && e.installment_total ? withInstallment(base, e.installment_no, e.installment_total) : description,
              ...amountChangePatch(e, v.amount),
            },
          })),
        )
      }
      toast.success('Lançamento atualizado')
      onDone()
      return
    }

    const base = { type: v.type, description, person_id, account_id, amount: v.amount, startMonth: m, due_date, notes }

    // ── parcelado ──
    if (v.mode === 'parcelado') {
      const plan = planInstallments({ ...base, count: v.count, amountIsTotal: v.amountIsTotal })
      insert.mutate({ entries: plan.entries, series: [plan.series] })
      const last = plan.entries[plan.entries.length - 1].month
      toast.success(`${v.count} parcelas criadas`, {
        description: `${monthShort(m)} a ${monthShort(last)} · ${formatBRL(plan.entries[0].amount)} cada`,
      })
      onDone()
      return
    }

    // ── recorrente ──
    if (v.mode === 'recorrente') {
      const plan = planRecurring({ ...base, endMonth: monthFromParam(v.endMonth) })
      insert.mutate({ entries: plan.entries, series: [plan.series] })
      toast.success('Lançamento mensal criado', {
        description: v.endMonth ? `de ${monthShort(m)} a ${monthShort(monthFromParam(v.endMonth)!)}` : `a partir de ${monthShort(m)}, sem data para acabar`,
      })
      onDone()
      return
    }

    // ── único ──
    const inst = parseInstallment(description)
    const entry: NewEntry & { id: string } = {
      id: crypto.randomUUID(),
      type: v.type,
      month: m,
      description,
      person_id,
      account_id,
      amount: v.amount,
      status: 'pendente',
      settled_amount: 0,
      settled_at: null,
      due_date,
      series_id: null,
      installment_no: inst?.no ?? null,
      installment_total: inst?.total ?? null,
      notes,
      sort_order: 0,
    }
    insert.mutate({ entries: [entry] })
    toast.success(v.type === 'receita' ? 'Receita lançada' : 'Despesa lançada', {
      description: `${description} · ${formatBRL(v.amount)}`,
      action: m !== activeMonth ? { label: `Ver ${monthShort(m)}`, onClick: () => setActiveMonth(m) } : undefined,
    })
    onDone()
  })

  const preview = useMemo(() => {
    const m = monthFromParam(month)
    if (!m) return null
    if (mode === 'parcelado' && amount != null && count >= 2) {
      const per = amountIsTotal ? splitAmount(amount, count)[0] : amount
      const total = amountIsTotal ? amount : per * count
      return `${count}× de ${formatBRL(per)} (total ${formatBRL(total)}) · ${monthShort(m)} a ${monthShort(addMonths(m, count - 1))}`
    }
    if (mode === 'recorrente') {
      const end = monthFromParam(endMonth)
      if (end && end >= m) return `${monthDiff(m, end) + 1} meses · ${monthShort(m)} a ${monthShort(end)}`
      return `Todo mês a partir de ${monthShort(m)} (sempre 12 meses à frente)`
    }
    return null
  }, [mode, amount, count, amountIsTotal, month, endMonth])

  const TypeIcon = income ? ArrowDownLeft : ArrowUpRight

  return (
    <form onSubmit={onSubmit} noValidate className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col">
      <div className="flex items-center justify-between px-5 pt-3">
        <DrawerTitle className="text-lg font-semibold">{editing ? 'Editar lançamento' : 'Novo lançamento'}</DrawerTitle>
        <DrawerDescription className="sr-only">
          Preencha o valor, de quem é e o mês. Use parcelar ou repetir para criar vários meses de uma vez.
        </DrawerDescription>
        <Button type="button" variant="ghost" size="icon" aria-label="Fechar" onClick={onDone}>
          <X />
        </Button>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pt-2 pb-4">
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <Segmented
              label="Tipo de lançamento"
              value={field.value}
              onChange={(t: EntryType) => field.onChange(t)}
              options={[
                {
                  value: 'receita',
                  label: (
                    <>
                      <ArrowDownLeft className="size-4" aria-hidden /> Receber
                    </>
                  ),
                  activeClassName: 'text-income-strong',
                },
                {
                  value: 'despesa',
                  label: (
                    <>
                      <ArrowUpRight className="size-4" aria-hidden /> Pagar
                    </>
                  ),
                  activeClassName: 'text-expense-strong',
                },
              ]}
            />
          )}
        />

        {/* valor */}
        <div>
          <Label htmlFor="qa-amount" className="flex items-center gap-1.5 text-muted-foreground">
            <TypeIcon className={cn('size-4', income ? 'text-income-strong' : 'text-expense-strong')} aria-hidden />
            {mode === 'parcelado' ? (amountIsTotal ? 'Valor total' : 'Valor de cada parcela') : 'Valor'}
          </Label>
          <Controller
            control={control}
            name="amount"
            render={({ field }) => (
              <MoneyInput
                id="qa-amount"
                size="lg"
                value={field.value}
                onChange={field.onChange}
                autoFocus={!editing}
                placeholder="0,00"
                aria-invalid={!!errors.amount}
                aria-describedby="qa-amount-hint"
              />
            )}
          />
          <p id="qa-amount-hint" className={cn('text-xs', errors.amount ? 'text-expense-strong' : 'text-muted-foreground')}>
            {errors.amount?.message ?? 'Pode deixar vazio se ainda não sabe (ex.: fatura que não fechou).'}
          </p>
        </div>

        {/* pessoa / conta */}
        <fieldset>
          <legend className="mb-2 text-sm font-medium">{income ? 'De quem?' : 'Qual conta?'}</legend>
          <div className="flex flex-wrap gap-2">
            {visibleChips.map((c) => {
              const active = selectedId === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => select(active ? null : c.id)}
                  className={cn(
                    'flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors',
                    active ? 'border-transparent bg-primary text-primary-foreground' : 'bg-card hover:bg-accent',
                  )}
                >
                  <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                  {c.name}
                  {active && <Check className="size-3.5" aria-hidden />}
                </button>
              )
            })}
            {hiddenChips > 0 && (
              <button
                type="button"
                onClick={() => setShowAllChips(true)}
                aria-label={`Mostrar mais ${hiddenChips}`}
                className="flex min-h-10 items-center rounded-full border px-3.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                +{hiddenChips}
              </button>
            )}
            {newName === null ? (
              <button
                type="button"
                onClick={() => setNewName('')}
                className="flex min-h-10 items-center gap-1.5 rounded-full border border-dashed px-3.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Plus className="size-4" aria-hidden /> {income ? 'Nova pessoa' : 'Nova conta'}
              </button>
            ) : (
              <div className="flex w-full gap-2">
                <Input
                  autoFocus
                  aria-label={income ? 'Nome da nova pessoa' : 'Nome da nova conta'}
                  placeholder={income ? 'Nome (ex.: Ryan)' : 'Nome (ex.: Cartão 1)'}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      createChip()
                    }
                    if (e.key === 'Escape') setNewName(null)
                  }}
                />
                <Button type="button" onClick={() => createChip()} disabled={!newName.trim()}>
                  Adicionar
                </Button>
                <Button type="button" variant="ghost" size="icon" aria-label="Cancelar" onClick={() => setNewName(null)}>
                  <X />
                </Button>
              </div>
            )}
          </div>
        </fieldset>

        {/* descrição */}
        <div className="space-y-1.5">
          <Label htmlFor="qa-desc">Descrição</Label>
          <Input
            id="qa-desc"
            list="qa-desc-list"
            autoComplete="off"
            placeholder={income ? 'Ex.: Mensalidade faculdade' : 'Ex.: Cartão 1 (total fatura)'}
            aria-invalid={!!errors.description}
            {...register('description', {
              onChange: (e) => {
                // se a descrição começa com o nome de alguém, já seleciona a pessoa
                if (!income || personId) return
                const name = derivePersonName(
                  e.target.value,
                  people.map((p) => p.name),
                )
                const p = name && people.find((x) => nameKey(x.name) === nameKey(name))
                if (p) setValue('personId', p.id)
              },
            })}
          />
          <datalist id="qa-desc-list">
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          {errors.description && <p className="text-xs text-expense-strong">{errors.description.message}</p>}
        </div>

        {/* mês + vencimento */}
        <div className="grid gap-3 min-[420px]:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="qa-month">{mode === 'parcelado' ? '1ª parcela em' : mode === 'recorrente' ? 'A partir de' : 'Mês'}</Label>
            <Input id="qa-month" type="month" {...register('month')} aria-invalid={!!errors.month} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="qa-due">
              Vencimento{' '}
              <span className="font-normal text-muted-foreground">{dueRequired ? '(obrigatório)' : '(opcional)'}</span>
            </Label>
            <Input
              id="qa-due"
              type="date"
              aria-invalid={!!errors.dueDate}
              aria-required={dueRequired}
              aria-describedby={errors.dueDate ? 'qa-due-error' : undefined}
              {...register('dueDate', { onChange: () => clearErrors('dueDate') })}
            />
            {errors.dueDate && (
              <p id="qa-due-error" className="text-xs text-expense-strong">
                {errors.dueDate.message}
              </p>
            )}
          </div>
        </div>

        {/* parcelar / repetir */}
        {!editing && (
          <div className="space-y-3 rounded-2xl border bg-background/60 p-4">
            <ToggleRow
              id="qa-parcelar"
              icon={<Layers className="size-4" aria-hidden />}
              label="Parcelar"
              hint="Gera 1/N, 2/N… nos meses seguintes"
              checked={mode === 'parcelado'}
              onChange={(on) => setValue('mode', on ? 'parcelado' : 'unico')}
            />
            {mode === 'parcelado' && (
              <div className="grid grid-cols-[6rem_1fr] items-end gap-3 pl-1">
                <div className="space-y-1.5">
                  <Label htmlFor="qa-count">Parcelas</Label>
                  <Input
                    id="qa-count"
                    type="number"
                    inputMode="numeric"
                    min={2}
                    max={60}
                    {...register('count', { valueAsNumber: true })}
                    aria-invalid={!!errors.count}
                  />
                </div>
                <Controller
                  control={control}
                  name="amountIsTotal"
                  render={({ field }) => (
                    <Segmented
                      size="sm"
                      label="O valor informado é"
                      value={field.value ? 'total' : 'parcela'}
                      onChange={(v) => field.onChange(v === 'total')}
                      options={[
                        { value: 'total', label: 'Valor total' },
                        { value: 'parcela', label: 'Por parcela' },
                      ]}
                    />
                  )}
                />
                {errors.count && <p className="col-span-2 text-xs text-expense-strong">{errors.count.message}</p>}
              </div>
            )}
            <div className="border-t" />
            <ToggleRow
              id="qa-repetir"
              icon={<Repeat className="size-4" aria-hidden />}
              label="Repetir todo mês"
              hint="Ex.: salário, vale-transporte"
              checked={mode === 'recorrente'}
              onChange={(on) => setValue('mode', on ? 'recorrente' : 'unico')}
            />
            {mode === 'recorrente' && (
              <div className="space-y-1.5 pl-1">
                <Label htmlFor="qa-end">
                  Até <span className="font-normal text-muted-foreground">(vazio = sem fim)</span>
                </Label>
                <Input id="qa-end" type="month" {...register('endMonth')} aria-invalid={!!errors.endMonth} />
                {errors.endMonth && <p className="text-xs text-expense-strong">{errors.endMonth.message}</p>}
              </div>
            )}
            {preview && (
              <p className="rounded-xl bg-muted px-3 py-2 text-xs font-medium text-muted-foreground" aria-live="polite">
                {preview}
              </p>
            )}
          </div>
        )}

        {editing?.series_id && (
          <Controller
            control={control}
            name="applyToNext"
            render={({ field }) => (
              <ToggleRow
                id="qa-apply"
                icon={<Layers className="size-4" aria-hidden />}
                label="Aplicar aos próximos meses"
                hint="Valor, pessoa/conta e descrição das próximas parcelas desta série"
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
        )}

        {showNotes ? (
          <div className="space-y-1.5">
            <Label htmlFor="qa-notes">Observação</Label>
            <Textarea id="qa-notes" rows={2} {...register('notes')} />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowNotes(true)}
            className="min-h-11 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            + Adicionar observação
          </button>
        )}
      </div>

      <div className="flex gap-2 border-t bg-card px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {editing && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            aria-label="Excluir lançamento"
            className="text-destructive"
            onClick={() => {
              onDone()
              window.setTimeout(() => actions.remove(editing), 120)
            }}
          >
            <Trash2 />
          </Button>
        )}
        <Button type="submit" size="lg" className="flex-1" disabled={isSubmitting}>
          {editing ? 'Salvar alterações' : mode === 'parcelado' ? `Criar ${count || ''} parcelas` : 'Salvar'}
        </Button>
      </div>
    </form>
  )
}

function ToggleRow({
  id,
  icon,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string
  icon: ReactNode
  label: string
  hint: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex min-h-11 items-center gap-3">
      <span className="flex size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">{icon}</span>
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}
