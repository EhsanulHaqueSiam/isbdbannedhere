import { Link, useRouterState, useHydrated } from '@tanstack/react-router'
import type { CategoryPayload, RegionKey, StudyBreakdownData, TravelBreakdownData } from '../data/payloads.ts'
import { distribution, statuses } from '../data/explorer.ts'
import type { Row } from '../data/rows.ts'
import { Bar } from './Viz.tsx'
import { Flag, StatusTag } from './ui.tsx'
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
      <Bar counts={counts} label={description} />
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
          <StatusTag status={visa.status} lang={lang} />
        </Link>
      ))}
    </details>
  )
}

const accessLabel = {
  en: { 'visa-free': 'Visa-free', voa: 'Visa on arrival', evisa: 'eVisa' },
  bn: { 'visa-free': 'ভিসা ছাড়া', voa: 'অন অ্যারাইভাল', evisa: 'ই-ভিসা' },
}

export function PassportAccess({ data, list, lang }: { data: TravelBreakdownData; list: Entries; lang: Lang }) {
  const hydrated = useHydrated()
  const linked = useRouterState({ select: state => state.location.hash === 'passport' })
  const passport = data.passport
  if (!passport) return null
  const byCode = new Map(list.map(item => [item.country, item]))
  const total = passport.groups.reduce((n, group) => n + group.items.length, 0)
  return (
    <details id="passport" className="category-fold category-passport" open={hydrated && linked}>
      <summary>{lang === 'en' ? 'Bangladesh passport' : 'বাংলাদেশি পাসপোর্ট'} · {num(total, lang)}</summary>
      <p>{lang === 'en' ? 'Published visa rules can differ from reported access. Check before booking.' : 'ঘোষিত ভিসার নিয়ম আর বাস্তব পরিস্থিতি আলাদা হতে পারে। বুকিংয়ের আগে যাচাই করুন।'}</p>
      <div className="passport-distribution" aria-hidden="true">
        {passport.groups.map(group => <span key={group.access} data-access={group.access} style={{ flex: group.items.length }} />)}
      </div>
      {passport.groups.map(group => (
        <details key={group.access} className="category-fold">
          <summary><span data-access={group.access} aria-hidden="true" />{accessLabel[lang][group.access]} · {num(group.items.length, lang)}</summary>
          {group.items.map(destination => {
            const item = byCode.get(destination.country)
            const content = (
              <>
                <span><Flag code={destination.country} /> {lang === 'bn' ? destination.nameBn : destination.name}</span>
                {destination.days != null && <small>{num(destination.days, lang)} {lang === 'bn' ? 'দিন' : destination.days === 1 ? 'day' : 'days'}</small>}
                {item && item.status !== 'none' && <StatusTag status={item.status} lang={lang} />}
              </>
            )
            return item ? (
              <Link key={destination.country} to="/{-$lang}/$category/$id" params={{ lang: langParam(lang), category: 'tourism', id: item.id }} className="category-pair">{content}</Link>
            ) : <div key={destination.country} className="category-pair">{content}</div>
          })}
        </details>
      ))}
      <a href={passport.url}>{lang === 'bn' ? 'ভিসার নিয়মের সূত্র' : 'Visa rules source'} · {fmtDate(passport.retrieved, lang)} ↗</a>
    </details>
  )
}
