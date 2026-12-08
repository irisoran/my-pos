import { useState } from 'react'
import { Plus, ShieldCheck } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useLoad, run, must } from '../../lib/admin'
import { dateTime } from '../../lib/format'
import { ROLE_LABELS, useSession } from '../../store/useSession'
import Modal from '../../components/Modal'
import UpgradeModal from '../../components/UpgradeModal'
import { usePro } from '../../lib/plan'
import { FREE_LIMITS } from '../../lib/config'
import { Field, Toggle, Segmented, Loading, ErrorBox, Empty, Badge, Select } from '../../components/admin/ui'

const PERMS = [
  ['كاشير', 'البيع وتسجيل الدخول فقط'],
  ['مدير فرع', 'المنتجات والفئات والوصفات، مخزون وجرد وتحويل من فرعه، تقارير فرعه، استرجاع فواتير فرعه'],
  ['مدير عام', 'كل شيء، بالإضافة إلى الموظفين والفروع والإعدادات وتقارير كل الفروع'],
]

export default function Employees() {
  const me = useSession((s) => s.employee)
  const [tab, setTab] = useState('staff')
  const [edit, setEdit] = useState(null)
  const [upgrade, setUpgrade] = useState(false)
  const pro = usePro()
  const { data, loading, error, reload } = useLoad(async () => {
    const [employees, branches] = await Promise.all([
      supabase.from('employees').select('id,full_name,phone,role,branch_id,is_active').order('full_name').then(must),
      supabase.from('branches').select('id,name').order('name').then(must),
    ])
    return { employees, branches }
  })
  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />
  const bName = (id) => data.branches.find((b) => b.id === id)?.name

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-3 flex gap-2">
        <Segmented className="flex-1" value={tab} onChange={setTab} options={[['staff', 'الموظفون'], ['attendance', 'الحضور والانصراف'], ['perms', 'الصلاحيات']]} />
        {tab === 'staff' && <button className="btn-primary px-4" onClick={() => setEdit({ full_name: '', phone: '', role: 'cashier', branch_id: data.branches[0]?.id || '', is_active: true, pin: '' })}><Plus size={20} /> موظف</button>}
      </div>

      {tab === 'staff' && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {data.employees.map((e) => (
            <li key={e.id}>
              <button onClick={() => setEdit({ ...e, phone: e.phone || '', branch_id: e.branch_id || data.branches[0]?.id || '', pin: '' })} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start active:bg-paper">
                <span><span className="block font-bold">{e.full_name}{e.id === me.id && ' (أنت)'}</span><span className="text-xs text-ink-soft">{e.role === 'general_manager' ? 'كل الفروع' : bName(e.branch_id) || '—'}{e.phone ? ` · ${e.phone}` : ''}</span></span>
                <span className="flex items-center gap-1.5"><Badge tone="bg-brand-soft text-brand-dark">{ROLE_LABELS[e.role]}</Badge>{!e.is_active && <Badge tone="bg-danger/10 text-danger">معطّل</Badge>}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {tab === 'attendance' && <Attendance />}

      {tab === 'perms' && (
        <ul className="space-y-2">
          {PERMS.map(([r, d]) => <li key={r} className="flex gap-3 rounded-2xl border border-line bg-white p-4"><ShieldCheck className="shrink-0 text-brand" /><span><b className="block">{r}</b><span className="text-sm text-ink-soft">{d}</span></span></li>)}
          <li className="px-1 text-xs text-ink-mute">يُفرض هذا على الخادم نفسه (RLS ودوال SQL)، فلا يمكن تجاوزه من الواجهة.</li>
        </ul>
      )}

      {upgrade && <UpgradeModal reason={`الباقة المجانية تسمح بكاشير واحد فقط (${FREE_LIMITS.cashiers}).`} onClose={() => setUpgrade(false)} />}
      {edit && <EmployeeForm pro={pro} nonGM={data.employees.filter((x) => x.role !== 'general_manager' && x.is_active).length} onLimit={() => setUpgrade(true)} initial={edit} branches={data.branches} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload() }} />}
    </div>
  )
}

function EmployeeForm({ initial, branches, onClose, onSaved, pro, nonGM, onLimit }) {
  const [f, setF] = useState(initial)
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const isNew = !f.id
  const needsBranch = f.role !== 'general_manager'

  const save = async () => {
    if (!f.full_name.trim()) return run(async () => { throw new Error('أدخل اسم الموظف') })
    if (needsBranch && !f.branch_id) return run(async () => { throw new Error('اختر الفرع') })
    if (isNew && !/^\d{4,6}$/.test(f.pin)) return run(async () => { throw new Error('PIN يجب أن يكون من 4 إلى 6 أرقام') })
    if (isNew && needsBranch && !pro && nonGM >= FREE_LIMITS.cashiers) return onLimit()
    setBusy(true)
    const ok = await run(async () => {
      const branch = needsBranch ? f.branch_id : null
      if (isNew) {
        must(await supabase.rpc('admin_create_employee', { p_branch: branch, p_name: f.full_name.trim(), p_role: f.role, p_pin: f.pin, p_phone: f.phone || null }))
      } else {
        must(await supabase.from('employees').update({ full_name: f.full_name.trim(), phone: f.phone || null, role: f.role, branch_id: branch, is_active: f.is_active }).eq('id', f.id))
        if (f.pin) must(await supabase.rpc('admin_set_pin', { p_employee: f.id, p_pin: f.pin }))
      }
    }, 'تم الحفظ')
    setBusy(false)
    if (ok) onSaved()
  }

  return (
    <Modal title={isNew ? 'موظف جديد' : 'تعديل موظف'} onClose={onClose}
      footer={<div className="flex gap-2 pb-2"><button className="btn-ghost flex-1" onClick={onClose}>إلغاء</button><button className="btn-primary flex-[2]" disabled={busy} onClick={save}>{busy ? '…' : 'حفظ'}</button></div>}>
      <div className="space-y-3 pb-3">
        <Field label="الاسم"><input className="field" value={f.full_name} onChange={(e) => set('full_name', e.target.value)} /></Field>
        <Field label="الهاتف"><input className="field" dir="ltr" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
        <Field label="الدور"><Segmented value={f.role} onChange={(v) => set('role', v)} options={[['cashier', 'كاشير'], ['branch_manager', 'مدير فرع'], ['general_manager', 'مدير عام']]} /></Field>
        {needsBranch && <Field label="الفرع"><Select value={f.branch_id} onChange={(v) => set('branch_id', v)}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}
        <Field label={isNew ? 'رمز PIN (4–6 أرقام)' : 'PIN جديد'} hint={isNew ? undefined : 'اتركه فارغًا إن لم ترد تغييره'}>
          <input className="field text-center tracking-widest" dir="ltr" inputMode="numeric" maxLength={6} value={f.pin} onChange={(e) => set('pin', e.target.value.replace(/\D/g, ''))} />
        </Field>
        {!isNew && <Toggle label="نشط" hint="الموظف المعطّل لا يستطيع الدخول" checked={f.is_active} onChange={(v) => set('is_active', v)} />}
      </div>
    </Modal>
  )
}

function Attendance() {
  const { data, loading, error, reload } = useLoad(async () =>
    must(await supabase.from('attendance_logs').select('id,clock_in,clock_out,employees(full_name),branches(name)').order('clock_in', { ascending: false }).limit(100)))
  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={reload} />
  const dur = (a, b) => { const m = Math.round((new Date(b) - new Date(a)) / 60000); return `${Math.floor(m / 60)}س ${m % 60}د` }
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
      {data.map((r) => (
        <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
          <span><span className="block font-bold">{r.employees?.full_name}</span><span className="text-xs text-ink-soft">{r.branches?.name} · {dateTime(r.clock_in)}</span></span>
          {r.clock_out ? <Badge>{dur(r.clock_in, r.clock_out)}</Badge> : <Badge tone="bg-brand-soft text-brand-dark">داخل الآن</Badge>}
        </li>
      ))}
      {data.length === 0 && <li><Empty>لا توجد سجلات</Empty></li>}
    </ul>
  )
}
