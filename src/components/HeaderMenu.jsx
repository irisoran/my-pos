import { useState } from 'react'
import { MoreVertical } from 'lucide-react'

/** قائمة الإجراءات الثانوية في شريط الكاشير (لتبقى الشاشة مرتّبة على الهاتف) */
export default function HeaderMenu({ items }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-label="المزيد" className="rounded-lg p-2 active:bg-paper"><MoreVertical size={20} /></button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <ul className="absolute end-0 top-full z-50 mt-1 w-60 overflow-hidden rounded-2xl border border-line bg-white py-1 shadow-xl">
            {items.filter(Boolean).map(({ key, label, Icon, onClick, href, tone }) => {
              const cls = `flex w-full items-center gap-3 px-4 py-3 text-start font-medium active:bg-paper ${tone || ''}`
              const body = <><Icon size={19} /> {label}</>
              return (
                <li key={key}>
                  {href
                    ? <a href={href} target="_blank" rel="noreferrer" className={cls} onClick={() => setOpen(false)}>{body}</a>
                    : <button className={cls} onClick={() => { setOpen(false); onClick() }}>{body}</button>}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
