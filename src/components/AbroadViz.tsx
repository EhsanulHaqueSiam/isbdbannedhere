import { Link } from '@tanstack/react-router'
import type { CategoryPayload, RegionKey, StudyBreakdownData, TravelBreakdownData } from '../data/payloads.ts'
import { distribution, statuses } from '../data/explorer.ts'
import type { Row } from '../data/rows.ts'
import { State, entryParams } from './Atlas.tsx'
import { Flag } from './ui.tsx'
import { fmtDate, statusLabel, type Lang } from '../lib/i18n.ts'
import { num } from '../lib/captions.ts'
import { langParam } from '../lib/lang.ts'

export const regionLabels: Record<Lang, Record<RegionKey, string>> = {
  en: { gulf: 'Middle East & North Africa', europe: 'Europe', asia: 'Asia-Pacific', americas_africa: 'Americas & Sub-Saharan Africa' },
  bn: { gulf: 'মধ্যপ্রাচ্য ও উত্তর আফ্রিকা', europe: 'ইউরোপ', asia: 'এশিয়া-প্যাসিফিক', americas_africa: 'আমেরিকা ও সাব-সাহারান আফ্রিকা' },
}

type Entries = CategoryPayload['list']

export function resultStatus(item: Entries[number], field?: Row) {
  return field ? item.access[field] ?? 'none' : item.status
}

export function statusCounts(list: Entries, field?: Row) {
  return distribution(field ? list.map(item => ({ status: resultStatus(item, field) })) : list)
}

/** Each bar shows a distribution. The number counts only confirmed limits. */
export function FilterBar({ title, flag, list, field, selected, onSelect, lang }: {
  title: string
  flag?: string
  list: Entries
  field?: Row
  selected: boolean
  onSelect: () => void
  lang: Lang
}) {
  const counts = statusCounts(list, field)
  const description = statuses.filter(s => counts[s]).map(s => `${statusLabel[lang][s]} ${num(counts[s], lang)}`).join(', ')
  return (
    <button type="button" className="category-filter" aria-pressed={selected} onClick={onSelect} title={description}>
      <span><Flag code={flag} />{title}</span>
      <span className="abar" role="img" aria-label={description}>{statuses.filter(s => counts[s]).map(s => <i key={s} className={s} style={{ flexGrow: counts[s] }} />)}</span>
      <span className="category-count">{num(counts.shut + counts.restricted, lang)} <small>/ {num(list.length, lang)}</small></span>
    </button>
  )
}

export function StudentVisas({ data, lang }: { data: StudyBreakdownData; lang: Lang }) {
  if (!data.studentVisas.length) return null
  return (
    <details className="category-fold">
      <summary>{lang === 'en' ? 'Student visa reports' : 'শিক্ষার্থী ভিসার রিপোর্ট'} · {num(data.studentVisas.length, lang)}</summary>
      {data.studentVisas.map(visa => (
        <Link key={visa.id} to="/{-$lang}/$category/$id" params={{ lang: langParam(lang), category: 'countries', id: visa.id }} search={{ field: 'student' }} className="category-pair">
          <span><Flag code={visa.code} /> {visa.name[lang]}</span>
          <State status={visa.status} lang={lang} />
        </Link>
      ))}
    </details>
  )
}

const passportWords = {
  en: { title: 'How long you can stay', note: 'Published rules can differ from what happens at the border. Check before booking.', days: 'days', unstated: 'not stated', evisa: 'eVisa destinations', source: 'Visa rules', key: { 'visa-free': 'Visa-free', voa: 'Visa on arrival' } },
  bn: { title: 'কত দিন থাকা যায়', note: 'ঘোষিত নিয়ম আর সীমান্তের বাস্তবতা আলাদা হতে পারে। বুকিংয়ের আগে যাচাই করুন।', days: 'দিন', unstated: 'উল্লেখ নেই', evisa: 'ই-ভিসার গন্তব্য', source: 'ভিসার নিয়ম', key: { 'visa-free': 'ভিসা ছাড়া', voa: 'অন অ্যারাইভাল' } },
}

/** Every destination this passport reaches without an embassy, longest stay first, with any report against it. */
export function PassportAccess({ data, list, lang }: { data: TravelBreakdownData; list: Entries; lang: Lang }) {
  const passport = data.passport
  if (!passport) return null
  const w = passportWords[lang]
  const byCode = new Map(list.map(item => [item.country, item]))
  const open = passport.groups.flatMap(g => g.access === 'evisa' ? [] : g.items.map(d => ({ ...d, access: g.access }))).sort((a, b) => (b.days ?? 0) - (a.days ?? 0) || a.name.localeCompare(b.name))
  const evisa = passport.groups.find(g => g.access === 'evisa')?.items ?? []
  const longest = Math.max(1, ...open.map(d => d.days ?? 0))
  const name = (d: { name: string; nameBn: string }) => lang === 'bn' ? d.nameBn : d.name
  const report = (code: string) => {
    const item = byCode.get(code)
    return item && item.status !== 'none' ? <State status={item.status} lang={lang} size={12} /> : null
  }
  const linked = (code: string, content: React.ReactNode) => {
    const item = byCode.get(code)
    return item ? <Link key={code} to="/{-$lang}/$category/$id" params={entryParams(item.href, lang)}>{content}</Link> : <div key={code}>{content}</div>
  }
  return (
    <section className="sect" id="passport">
      <h2 className="an">{w.title}</h2>
      <div className="stays">
        {open.map(d => linked(d.country, <>
          <span><Flag code={d.country} /> {name(d)}{report(d.country)}</span>
          <i className={d.access} style={{ width: `${((d.days ?? 0) / longest) * 100}%` }} />
          <b>{d.days ? num(d.days, lang) : w.unstated}</b>
        </>))}
      </div>
      <p className="map-key">
        {(['visa-free', 'voa'] as const).map(a => <span key={a}><svg viewBox="0 0 13 13" aria-hidden="true"><rect className={`w-${a}`} width="13" height="13" rx="2" /></svg>{w.key[a]}, {w.days}</span>)}
        <a className="under" href={passport.url}>{w.source} · {fmtDate(passport.retrieved, lang)} ↗</a>
      </p>
      <p className="quietly" style={{ marginTop: 10 }}>{w.note}</p>
      <details className="category-fold" style={{ marginTop: 18 }}>
        <summary>{w.evisa} · {num(evisa.length, lang)}</summary>
        <div className="evisas">{evisa.map(d => linked(d.country, <><Flag code={d.country} /> {name(d)}{report(d.country)}{d.days ? <small>{num(d.days, lang)} {w.days}</small> : null}</>))}</div>
      </details>
    </section>
  )
}
