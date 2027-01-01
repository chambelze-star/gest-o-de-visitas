import { useState } from 'react'
import type { FormEvent } from 'react'
import { Field, Input, Textarea } from './ui'
import type { Visit, VisitPlain } from '../types'
import { todayIso, validateDate, validatePhone, validateRequired } from '../lib/validation'

export function VisitForm({
  initial,
  onSubmit,
}: {
  initial: Visit | null
  onSubmit: (plain: VisitPlain) => void
}) {
  const [form, setForm] = useState<VisitPlain>(() =>
    initial
      ? { ...initial.data }
      : {
          dataVisita: todayIso(),
          nomeCliente: '',
          telefone: '',
          morada: '',
          resultado: '',
          observacoes: '',
        },
  )
  const [errors, setErrors] = useState<Record<string, string>>({})

  function set<K extends keyof VisitPlain>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    const d = validateDate(form.dataVisita)
    if (d) errs.dataVisita = d
    const n = validateRequired(form.nomeCliente, 'O nome do cliente')
    if (n) errs.nomeCliente = n
    const p = validatePhone(form.telefone)
    if (p) errs.telefone = p
    setErrors(errs)
    if (Object.keys(errs).length > 0) return
    onSubmit({ ...form, nomeCliente: form.nomeCliente.trim() })
  }

  return (
    <form id="visit-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Data da visita" htmlFor="f-data" error={errors.dataVisita}>
          <Input
            id="f-data"
            type="date"
            value={form.dataVisita}
            onChange={(e) => set('dataVisita', e.target.value)}
            required
          />
        </Field>
        <Field label="Nome do cliente" htmlFor="f-nome" error={errors.nomeCliente}>
          <Input
            id="f-nome"
            type="text"
            value={form.nomeCliente}
            onChange={(e) => set('nomeCliente', e.target.value)}
            placeholder="Nome do cliente"
            autoFocus={!initial}
            required
          />
        </Field>
        <Field label="Telefone" htmlFor="f-telefone" error={errors.telefone}>
          <Input
            id="f-telefone"
            type="tel"
            inputMode="tel"
            value={form.telefone}
            onChange={(e) => set('telefone', e.target.value)}
            placeholder="9XX XXX XXX"
            required
          />
        </Field>
        <Field label="Morada" htmlFor="f-morada">
          <Input
            id="f-morada"
            type="text"
            value={form.morada}
            onChange={(e) => set('morada', e.target.value)}
            placeholder="Morada"
          />
        </Field>
        <Field label="Resultado" htmlFor="f-resultado">
          <Input
            id="f-resultado"
            type="text"
            value={form.resultado}
            onChange={(e) => set('resultado', e.target.value)}
            placeholder="Resultado da visita"
          />
        </Field>
      </div>

      <Field label="Observações" htmlFor="f-obs" hint="Várias linhas permitidas.">
        <Textarea
          id="f-obs"
          value={form.observacoes}
          onChange={(e) => set('observacoes', e.target.value)}
          placeholder="Notas sobre a visita…"
          rows={4}
        />
      </Field>
    </form>
  )
}
