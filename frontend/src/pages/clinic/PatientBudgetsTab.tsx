import { useEffect, useState, useCallback } from 'react'
import { Card, Badge, PageLoader } from '../../components/ui/misc'
import { Button } from '../../components/ui/Button'
import { Input, Select } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { api, apiError } from '../../lib/api'
import { toast } from '../../components/ui/toast'
import type { Budget, Treatment, BudgetStatus } from '../../lib/clinicalTypes'
import { BUDGET_STATUS_LABEL, money } from '../../lib/clinicalTypes'

interface DraftItem { description: string; tooth_number: string; quantity: string; unit_price: string }
const emptyItem: DraftItem = { description: '', tooth_number: '', quantity: '1', unit_price: '' }

const statusTone: Record<BudgetStatus, 'zinc' | 'green' | 'red' | 'indigo'> = {
  draft: 'zinc', approved: 'green', rejected: 'red', completed: 'indigo',
}

export function PatientBudgetsTab({ patientId, canManage }: { patientId: string; canManage: boolean }) {
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [catalog, setCatalog] = useState<Treatment[]>([])
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<Budget | null>(null)

  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('Presupuesto')
  const [items, setItems] = useState<DraftItem[]>([{ ...emptyItem }])
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get(`/clinic/patients/${patientId}/budgets`)
      setBudgets(data.data)
    } catch (err) { toast.error(apiError(err)) } finally { setLoading(false) }
  }, [patientId])

  useEffect(() => { void load() }, [load])
  useEffect(() => { api.get('/clinic/treatments?active_only=1').then(({ data }) => setCatalog(data.data)).catch(() => {}) }, [])

  const draftTotal = items.reduce((s, it) => s + (Number(it.quantity || 1) * Number(it.unit_price || 0)), 0)

  const setItem = (i: number, patch: Partial<DraftItem>) => setItems((arr) => arr.map((it, idx) => idx === i ? { ...it, ...patch } : it))
  const pickCatalog = (i: number, id: string) => {
    const t = catalog.find((c) => c.id === id)
    if (t) setItem(i, { description: t.name, unit_price: String(t.default_price) })
  }

  const create = async () => {
    const valid = items.filter((it) => it.description && it.unit_price)
    if (valid.length === 0) return toast.error('Agrega al menos un ítem con descripción y precio.')
    setSaving(true)
    try {
      await api.post(`/clinic/patients/${patientId}/budgets`, {
        title,
        items: valid.map((it) => ({
          description: it.description,
          tooth_number: it.tooth_number || null,
          quantity: Number(it.quantity || 1),
          unit_price: Number(it.unit_price),
        })),
      })
      toast.success('Presupuesto creado.')
      setOpen(false); setItems([{ ...emptyItem }]); setTitle('Presupuesto')
      void load()
    } catch (err) { toast.error(apiError(err)) } finally { setSaving(false) }
  }

  const openBudget = async (id: string) => {
    try {
      const { data } = await api.get(`/clinic/patients/${patientId}/budgets/${id}`)
      setExpanded(data.data)
    } catch (err) { toast.error(apiError(err)) }
  }
  const changeStatus = async (status: string) => {
    if (!expanded) return
    try {
      const { data } = await api.patch(`/clinic/patients/${patientId}/budgets/${expanded.id}`, { status })
      setExpanded(data.data); void load()
    } catch (err) { toast.error(apiError(err)) }
  }
  const remove = async (id: string) => {
    if (!confirm('¿Eliminar presupuesto?')) return
    try { await api.delete(`/clinic/patients/${patientId}/budgets/${id}`); setExpanded(null); void load() } catch (err) { toast.error(apiError(err)) }
  }

  if (loading) return <PageLoader />

  return (
    <div className="space-y-4">
      {canManage && <div className="flex justify-end"><Button size="sm" onClick={() => setOpen(true)}>+ Nuevo presupuesto</Button></div>}

      {budgets.length === 0 ? (
        <Card className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">Sin presupuestos.</Card>
      ) : (
        <div className="grid gap-3">
          {budgets.map((b) => (
            <Card key={b.id} className="flex items-center justify-between p-4">
              <button onClick={() => openBudget(b.id)} className="flex-1 text-left">
                <p className="font-medium">{b.title}</p>
                <p className="text-xs text-zinc-400">{b.items_count} ítem(s) · {new Date(b.created_at).toLocaleDateString('es-SV')}</p>
              </button>
              <div className="flex items-center gap-3">
                <Badge tone={statusTone[b.status]}>{BUDGET_STATUS_LABEL[b.status]}</Badge>
                <span className="font-semibold tabular-nums">{money(b.total)}</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Crear presupuesto */}
      <Modal open={open} onClose={() => setOpen(false)} title="Nuevo presupuesto" footer={<>
        <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
        <Button onClick={create} loading={saving}>Crear ({money(draftTotal)})</Button>
      </>}>
        <div className="space-y-4">
          <Input id="bt" label="Título" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="space-y-2">
            <p className="field-label">Ítems</p>
            {items.map((it, i) => (
              <div key={i} className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-700">
                <div className="grid grid-cols-2 gap-2">
                  <div className="col-span-2">
                    <Select id={`c${i}`} value="" onChange={(e) => pickCatalog(i, e.target.value)}>
                      <option value="">Elegir del catálogo (opcional)…</option>
                      {catalog.map((t) => <option key={t.id} value={t.id}>{t.name} ({money(t.default_price)})</option>)}
                    </Select>
                  </div>
                  <div className="col-span-2">
                    <Input id={`d${i}`} placeholder="Descripción" value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} />
                  </div>
                  <Input id={`t${i}`} placeholder="Diente" value={it.tooth_number} onChange={(e) => setItem(i, { tooth_number: e.target.value })} />
                  <Input id={`q${i}`} type="number" placeholder="Cant." value={it.quantity} onChange={(e) => setItem(i, { quantity: e.target.value })} />
                  <Input id={`p${i}`} type="number" placeholder="Precio unit. $" value={it.unit_price} onChange={(e) => setItem(i, { unit_price: e.target.value })} />
                  <div className="flex items-center justify-between">
                    <span className="text-sm tabular-nums text-zinc-500">{money(Number(it.quantity || 1) * Number(it.unit_price || 0))}</span>
                    {items.length > 1 && <button onClick={() => setItems((a) => a.filter((_, idx) => idx !== i))} className="text-xs text-red-500">Quitar</button>}
                  </div>
                </div>
              </div>
            ))}
            <Button size="sm" variant="secondary" onClick={() => setItems((a) => [...a, { ...emptyItem }])}>+ Agregar ítem</Button>
          </div>
          <div className="flex justify-between border-t border-zinc-100 pt-3 text-sm font-semibold dark:border-zinc-800">
            <span>Total</span><span className="tabular-nums">{money(draftTotal)}</span>
          </div>
        </div>
      </Modal>

      {/* Ver presupuesto */}
      <Modal open={!!expanded} onClose={() => setExpanded(null)} title={expanded?.title ?? ''} footer={
        canManage ? <>
          <Button variant="danger" size="sm" onClick={() => expanded && remove(expanded.id)}>Eliminar</Button>
          <div className="flex-1" />
          <Select id="bs" value={expanded?.status ?? 'draft'} onChange={(e) => changeStatus(e.target.value)} className="!w-40">
            {Object.entries(BUDGET_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </> : undefined
      }>
        {expanded && (
          <div className="space-y-3">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-100 text-left text-xs uppercase text-zinc-400 dark:border-zinc-800">
                  <th className="py-2 font-medium">Descripción</th>
                  <th className="py-2 font-medium">Diente</th>
                  <th className="py-2 text-right font-medium">Cant.</th>
                  <th className="py-2 text-right font-medium">P. unit</th>
                  <th className="py-2 text-right font-medium">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {expanded.items?.map((it) => (
                  <tr key={it.id} className="border-b border-zinc-50 dark:border-zinc-800/60">
                    <td className="py-2">{it.description}</td>
                    <td className="py-2 text-zinc-500">{it.tooth_number ?? '—'}</td>
                    <td className="py-2 text-right tabular-nums">{it.quantity}</td>
                    <td className="py-2 text-right tabular-nums">{money(it.unit_price)}</td>
                    <td className="py-2 text-right tabular-nums">{money(it.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-zinc-100 dark:border-zinc-800">
                  <td colSpan={4} className="py-2 text-right font-medium">Total</td>
                  <td className="py-2 text-right font-semibold tabular-nums">{money(expanded.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Modal>
    </div>
  )
}
