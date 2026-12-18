-- ============================================================================
-- View month_summary: totais por mês, sempre calculados (nunca gravados).
-- security_invoker = true ⇒ a view respeita o RLS de quem consulta.
-- ============================================================================

create or replace view public.month_summary
with (security_invoker = true)
as
select
  e.user_id,
  e.month,
  coalesce(sum(e.amount) filter (where e.type = 'receita'), 0)::numeric(12, 2)                     as receita_total,
  coalesce(sum(e.settled_amount) filter (where e.type = 'receita' and e.status <> 'pendente'), 0)::numeric(12, 2) as recebido,
  coalesce(sum(greatest(e.amount - e.settled_amount, 0))
           filter (where e.type = 'receita' and e.status <> 'concluido'), 0)::numeric(12, 2)        as a_receber,
  coalesce(sum(e.amount) filter (where e.type = 'despesa'), 0)::numeric(12, 2)                     as despesa_total,
  coalesce(sum(e.settled_amount) filter (where e.type = 'despesa' and e.status <> 'pendente'), 0)::numeric(12, 2) as pago,
  coalesce(sum(greatest(e.amount - e.settled_amount, 0))
           filter (where e.type = 'despesa' and e.status <> 'concluido'), 0)::numeric(12, 2)        as a_pagar,
  (coalesce(sum(e.amount) filter (where e.type = 'receita'), 0)
    - coalesce(sum(e.amount) filter (where e.type = 'despesa'), 0))::numeric(12, 2)                as saldo_previsto,
  (coalesce(sum(e.settled_amount) filter (where e.type = 'receita' and e.status <> 'pendente'), 0)
    - coalesce(sum(e.settled_amount) filter (where e.type = 'despesa' and e.status <> 'pendente'), 0))::numeric(12, 2) as saldo_em_maos
from public.entries e
group by e.user_id, e.month;

revoke all on public.month_summary from anon;
grant select on public.month_summary to authenticated;
