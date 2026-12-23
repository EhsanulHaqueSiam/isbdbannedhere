import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import type { AbroadSummary, RegionKey, RowBreakdownData, StudyBreakdownData, TravelBreakdownData } from '../data/payloads.ts'
import type { Status } from '../data/derive.ts'
import type { Category, Row } from '../data/rows.ts'
import { Bar } from './Viz.tsx'
import { Flag, StatusIcon } from './ui.tsx'
import { fmtDate, rowLabel, statusLabel, type Lang } from '../lib/i18n.ts'
import { num } from '../lib/captions.ts'
import { countrySlug } from '../lib/places.ts'
import { langParam } from '../lib/lang.ts'

const activeCount = (c: Partial<Record<Status, number>>) =>
  (c.shut ?? 0) + (c.disputed ?? 0) + (c.restricted ?? 0) + (c.unclear ?? 0)

const regionLabels: Record<Lang, Record<RegionKey, string>> = {
  en: { gulf: 'Middle East & North Africa', europe: 'Europe', asia: 'Asia-Pacific', americas_africa: 'Americas & Sub-Saharan Africa' },
  bn: { gulf: 'মধ্যপ্রাচ্য ও উত্তর আফ্রিকা', europe: 'ইউরোপ', asia: 'এশিয়া-প্যাসিফিক', americas_africa: 'আমেরিকা ও আফ্রিকা' },
}

const words = {
  en: {
    heading: 'Every field at a glance: study, travel & companies',
    sub: 'Where Bangladeshi students, travellers, workers and online users face bans, restrictions, or open paths.',
    tabAll: 'All',
    tabStudy: 'Study',
    tabTravel: 'Travel',
    tabCompany: 'Companies',
    studyTitle: 'Abroad study',
    studyUnit: (c: number, u: number) => `${c} ${c === 1 ? 'country' : 'countries'} · ${u} ${u === 1 ? 'uni' : 'unis'}`,
    studySub: (c: number, u: number) => `${c} countries · ${u} universities with active restrictions`,
    byDegree: 'Universities by degree level',
    allUnis: 'All universities',
    checkStudy: 'Check study country',
    travelTitle: 'Abroad travel',
    travelUnit: (c: number, r: number) => `${c} ${c === 1 ? 'country' : 'countries'}${r ? ` · ${r} reopened` : ''}`,
    travelSub: (c: number, r: number) => `${c} countries restrict or ban entry/transit${r ? ` · ${r} reopened` : ''}`,
    entryTransit: 'Tourist visas & transit',
    passportBar: (total: number) => `Bangladesh passport nominal access · ${total} places`,
    vf: 'Visa-free',
    voa: 'On arrival',
    evisa: 'eVisa',
    allTravel: 'All destinations',
    checkTravel: 'Check travel country',
    compTitle: 'Companies & platforms',
    compUnit: (n: number, r: number) => `${n} blocked/limited${r ? ` · ${r} launched` : ''}`,
    compSub: (n: number, of: number) => `${n} of ${of} global platforms block or restrict Bangladesh`,
    byService: 'By what is blocked',
    reopenedList: 'Launched / reopened in Bangladesh',
    allComps: 'All companies',
    matrixTitle: 'Every tracked country: study, travel & work',
    affectedOnly: (n: number) => `With issues (${n})`,
    allTracked: (n: number) => `All countries (${n})`,
    allRegions: 'All regions',
    colStudy: 'Study',
    colTravel: 'Travel',
    colWork: 'Work',
    unisTag: (n: number) => `${n} ${n === 1 ? 'uni' : 'unis'}`,
    byCountryTitle: 'Where students face university issues · tap a country to filter',
    allCountries: 'All countries',
    studentVisasTitle: 'Country-level student visa restrictions',
    passportHeading: 'Where Bangladeshi passport holders can still travel',
    passportNote: (d: string) => `From Wikipedia / Timatic as of ${fmtDate(d)}. Marked entries have active tourist restrictions despite nominal access.`,
    showList: (n: number) => `Show ${n} places`,
    days: (d: number) => `${d}d`,
    warningNote: 'restricted despite nominal access',
    rowFilterTitle: {
      company: 'What global companies block · tap a row to filter',
      country: 'Visas by track · tap a row to filter',
      city: 'City access by purpose · tap a row to filter',
      publication: 'Creator & academic access · tap a row to filter',
    } as Record<string, string>,
    regionFilterTitle: 'Countries by world region · tap a region to filter',
    cityCountryTitle: 'Cities by country · tap a country to filter',
    clear: 'Clear ×',
  },
  bn: {
    heading: 'এক নজরে সব খাত: পড়াশোনা, ভ্রমণ ও কোম্পানি',
    sub: 'বিদেশে পড়াশোনা, ভ্রমণ, কাজ ও অনলাইন প্ল্যাটফর্মে বাংলাদেশিরা কোথায় নিষেধাজ্ঞা বা সীমাবদ্ধতার মুখে পড়ছেন।',
    tabAll: 'সব',
    tabStudy: 'পড়াশোনা',
    tabTravel: 'ভ্রমণ',
    tabCompany: 'কোম্পানি',
    studyTitle: 'বিদেশে পড়াশোনা',
    studyUnit: (c: number, u: number) => `${num(c, 'bn')} দেশ · ${num(u, 'bn')} বিশ্ব.`,
    studySub: (c: number, u: number) => `${num(c, 'bn')}টি দেশ · ${num(u, 'bn')}টি বিশ্ববিদ্যালয়ে সক্রিয় নিষেধাজ্ঞা বা সীমা`,
    byDegree: 'ডিগ্রি অনুযায়ী বিশ্ববিদ্যালয়',
    allUnis: 'সব বিশ্ববিদ্যালয়',
    checkStudy: 'পড়াশোনার দেশ যাচাই',
    travelTitle: 'বিদেশ ভ্রমণ',
    travelUnit: (c: number, r: number) => `${num(c, 'bn')} দেশ${r ? ` · ${num(r, 'bn')} আবার খোলা` : ''}`,
    travelSub: (c: number, r: number) => `${num(c, 'bn')}টি দেশে প্রবেশ বা ট্রানজিটে নিষেধাজ্ঞা/সীমা${r ? ` · ${num(r, 'bn')}টি আবার খুলেছে` : ''}`,
    entryTransit: 'ট্যুরিস্ট ভিসা ও ট্রানজিট',
    passportBar: (total: number) => `বাংলাদেশি পাসপোর্টে কাগজে-কলমে প্রবেশাধিকার · ${num(total, 'bn')}টি জায়গা`,
    vf: 'ভিসামুক্ত',
    voa: 'অন-অ্যারাইভাল',
    evisa: 'ই-ভিসা',
    allTravel: 'সব ভ্রমণ গন্তব্য',
    checkTravel: 'ভ্রমণের দেশ যাচাই',
    compTitle: 'কোম্পানি ও প্ল্যাটফর্ম',
    compUnit: (n: number, r: number) => `${num(n, 'bn')} বন্ধ/সীমিত${r ? ` · ${num(r, 'bn')} চালু হয়েছে` : ''}`,
    compSub: (n: number, of: number) => `${num(of, 'bn')}টির মধ্যে ${num(n, 'bn')}টি বৈশ্বিক প্ল্যাটফর্ম বাংলাদেশে বন্ধ বা সীমিত`,
    byService: 'কী কী বন্ধ বা সীমিত',
    reopenedList: 'বাংলাদেশে চালু হয়েছে',
    allComps: 'সব কোম্পানি',
    matrixTitle: 'প্রতিটি দেশের অবস্থা: পড়াশোনা, ভ্রমণ ও কাজ',
    affectedOnly: (n: number) => `সমস্যা আছে (${num(n, 'bn')})`,
    allTracked: (n: number) => `সব দেশ (${num(n, 'bn')})`,
    allRegions: 'সব অঞ্চল',
    colStudy: 'পড়াশোনা',
    colTravel: 'ভ্রমণ',
    colWork: 'কাজ',
    unisTag: (n: number) => `${num(n, 'bn')} বিশ্ব.`,
    byCountryTitle: 'দেশ অনুযায়ী বিশ্ববিদ্যালয়ের নিষেধাজ্ঞা · ছাঁকতে দেশে ট্যাপ করুন',
    allCountries: 'সব দেশ',
    studentVisasTitle: 'দেশভিত্তিক স্টুডেন্ট ভিসার বিধিনিষেধ',
    passportHeading: 'বাংলাদেশি পাসপোর্টে যেসব দেশে এখনও সহজে যাওয়া যায়',
    passportNote: (d: string) => `উইকিপিডিয়া / টিম্যাটিক (${fmtDate(d, 'bn')})। চিহ্নিত দেশগুলোতে কাগজে প্রবেশাধিকার থাকলেও বর্তমানে বিধিনিষেধ আছে।`,
    showList: (n: number) => `${num(n, 'bn')}টি দেশ দেখুন`,
    days: (d: number) => `${num(d, 'bn')} দিন`,
    warningNote: 'কাগজে সুবিধা থাকলেও বর্তমানে সীমিত',
    rowFilterTitle: {
      company: 'বৈশ্বিক কোম্পানিগুলো কী বন্ধ রেখেছে · ছাঁকতে ট্যাপ করুন',
      country: 'ভিসার ধরন অনুযায়ী · ছাঁকতে ট্যাপ করুন',
      city: 'শহর অনুযায়ী প্রবেশাধিকার · ছাঁকতে ট্যাপ করুন',
      publication: 'প্রকাশনা ও ক্রিয়েটর সুবিধা · ছাঁকতে ট্যাপ করুন',
    } as Record<string, string>,
    regionFilterTitle: 'অঞ্চল অনুযায়ী দেশ · ছাঁকতে অঞ্চলে ট্যাপ করুন',
    cityCountryTitle: 'দেশ অনুযায়ী শহর · ছাঁকতে দেশে ট্যাপ করুন',
    clear: 'সব দেখুন ×',
  },
} satisfies Record<Lang, unknown>

/** Home-page visual overview covering Abroad Study, Abroad Travel, Companies, and every tracked country. */
export function AbroadBoard({ data, lang }: { data: AbroadSummary; lang: Lang }) {
  const w = words[lang]
  const L = langParam(lang)
  const [view, setView] = useState<'all' | 'study' | 'travel' | 'company'>('all')
  const [showAllCountries, setShowAllCountries] = useState(false)
  const [region, setRegion] = useState<RegionKey | 'all'>('all')

  const uniActive = data.study.unis.reported - data.study.unis.reopened
  const compActive = data.companies.counts.reported - data.companies.counts.reopened
  const affectedCount = data.matrix.filter((r) => r.affected).length
  const filtered = data.matrix.filter((r) => {
    if (region !== 'all' && r.region !== region) return false
    if (view === 'study') return showAllCountries ? true : r.study !== 'none'
    if (view === 'travel') return showAllCountries ? true : r.visit !== 'none'
    return showAllCountries ? true : r.affected
  })
  const pp = data.travel.passport

  return (
    <section className="pad" id="abroad" style={{ scrollMarginTop: 12 }}>
      <div className="ab-head">
        <div>
          <h2 className="an" style={{ fontSize: 'clamp(26px, 7vw, 36px)' }}>{w.heading}</h2>
          <p className="lab" style={{ marginTop: 4 }}>{w.sub}</p>
        </div>
        <div className="seg" role="group" aria-label={w.heading}>
          {(['all', 'study', 'travel', 'company'] as const).map((k) => (
            <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>
              {k === 'all' ? w.tabAll : k === 'study' ? w.tabStudy : k === 'travel' ? w.tabTravel : w.tabCompany}
            </button>
          ))}
        </div>
      </div>

      <div className={`ab-cards${view === 'all' ? ' ab-cards-3' : ''}`} style={{ marginTop: 14 }}>
        {(view === 'all' || view === 'study') && (
          <div className="pn ab-card">
            <div className="ab-top">
              <div>
                <p className="lab">{w.studyTitle}</p>
                <p className="an ab-big">{num(uniActive, lang)} <span className="lab ab-sub">{w.studyUnit(data.study.countries, uniActive)}</span></p>
              </div>
              <StatusIcon status="shut" />
            </div>
            <p className="body" style={{ fontSize: 13.5, marginTop: 4 }}>{w.studySub(data.study.countries, uniActive)}</p>
            <div style={{ marginTop: 10 }}>
              <Bar
                counts={{
                  shut: data.study.unis.shut,
                  disputed: data.study.unis.disputed,
                  restricted: data.study.unis.restricted,
                  unclear: data.study.unis.unclear,
                  reopened: data.study.unis.reopened,
                  none: data.study.unis.total - data.study.unis.reported,
                }}
                label={w.studySub(data.study.countries, uniActive)}
              />
            </div>
            <p className="lab" style={{ marginTop: 14 }}>{w.byDegree}</p>
            <div className="ab-lvls">
              {data.study.levels.map((lv) => (
                <div key={lv.row} className="ab-lvl">
                  <span className="lab">{rowLabel[lang][lv.row]}</span>
                  <Bar counts={lv.counts} label={`${rowLabel[lang][lv.row]}: ${activeCount(lv.counts)}`} />
                  <b className="an">{num(activeCount(lv.counts), lang)}</b>
                </div>
              ))}
            </div>
            <div className="ab-links">
              <Link to="/{-$lang}/$category" params={{ lang: L, category: 'universities' }} className="more">{w.allUnis}<span className="chev">→</span></Link>
              <Link to="/{-$lang}/check" params={{ lang: L }} search={{ p: 'study' }} className="more">{w.checkStudy}<span className="chev">→</span></Link>
            </div>
          </div>
        )}

        {(view === 'all' || view === 'travel') && (
          <div className="pn ab-card">
            <div className="ab-top">
              <div>
                <p className="lab">{w.travelTitle}</p>
                <p className="an ab-big">{num(data.travel.countries, lang)} <span className="lab ab-sub">{w.travelUnit(data.travel.countries, data.travel.tourism.reopened)}</span></p>
              </div>
              <StatusIcon status="restricted" />
            </div>
            <p className="body" style={{ fontSize: 13.5, marginTop: 4 }}>{w.travelSub(data.travel.countries, data.travel.tourism.reopened)}</p>
            <div style={{ marginTop: 10 }}>
              <Bar
                counts={{
                  shut: data.travel.tourism.shut,
                  disputed: data.travel.tourism.disputed,
                  restricted: data.travel.tourism.restricted,
                  unclear: data.travel.tourism.unclear,
                  reopened: data.travel.tourism.reopened,
                  none: data.travel.tourism.total - data.travel.tourism.reported,
                }}
                label={w.travelSub(data.travel.countries, data.travel.tourism.reopened)}
              />
            </div>
            <p className="lab" style={{ marginTop: 14 }}>{w.entryTransit}</p>
            <div className="ab-lvls">
              {data.travel.rows.map((tr) => (
                <div key={tr.row} className="ab-lvl">
                  <span className="lab">{rowLabel[lang][tr.row]}</span>
                  <Bar counts={tr.counts} label={`${rowLabel[lang][tr.row]}: ${activeCount(tr.counts)}`} />
                  <b className="an">{num(activeCount(tr.counts), lang)}</b>
                </div>
              ))}
            </div>
            <p className="lab" style={{ marginTop: 14 }}>{w.passportBar(pp.total)}</p>
            <div className="ab-ppbar" role="img" aria-label={`${pp.visaFree} ${w.vf}, ${pp.voa} ${w.voa}, ${pp.evisa} ${w.evisa}`}>
              <i className="vf" style={{ flex: pp.visaFree }} />
              <i className="voa" style={{ flex: pp.voa }} />
              <i className="ev" style={{ flex: pp.evisa }} />
            </div>
            <p className="lab legend" style={{ marginTop: 6 }}>
              <span><i className="reopened" />{num(pp.visaFree, lang)} {w.vf}</span>
              <span><i className="restricted" />{num(pp.voa, lang)} {w.voa}</span>
              <span><i />{num(pp.evisa, lang)} {w.evisa}</span>
            </p>
            <div className="ab-links">
              <Link to="/{-$lang}/$category" params={{ lang: L, category: 'tourism' }} className="more">{w.allTravel}<span className="chev">→</span></Link>
              <Link to="/{-$lang}/check" params={{ lang: L }} search={{ p: 'visit' }} className="more">{w.checkTravel}<span className="chev">→</span></Link>
            </div>
          </div>
        )}

        {(view === 'all' || view === 'company') && (
          <div className="pn ab-card">
            <div className="ab-top">
              <div>
                <p className="lab">{w.compTitle}</p>
                <p className="an ab-big">{num(compActive, lang)} <span className="lab ab-sub">{w.compUnit(compActive, data.companies.counts.reopened)}</span></p>
              </div>
              <StatusIcon status="shut" />
            </div>
            <p className="body" style={{ fontSize: 13.5, marginTop: 4 }}>{w.compSub(compActive, data.companies.counts.total)}</p>
            <div style={{ marginTop: 10 }}>
              <Bar
                counts={{
                  shut: data.companies.counts.shut,
                  disputed: data.companies.counts.disputed,
                  restricted: data.companies.counts.restricted,
                  unclear: data.companies.counts.unclear,
                  reopened: data.companies.counts.reopened,
                  none: data.companies.counts.total - data.companies.counts.reported,
                }}
                label={w.compSub(compActive, data.companies.counts.total)}
              />
            </div>
            <p className="lab" style={{ marginTop: 14 }}>{w.byService}</p>
            <div className="ab-lvls">
              {data.companies.rows.map((cr) => (
                <div key={cr.row} className="ab-lvl">
                  <span className="lab">{rowLabel[lang][cr.row]}</span>
                  <Bar counts={cr.counts} label={`${rowLabel[lang][cr.row]}: ${activeCount(cr.counts)}`} />
                  <b className="an">{num(activeCount(cr.counts), lang)}</b>
                </div>
              ))}
            </div>
            {data.companies.reopenedNames.length > 0 && (
              <p className="lab" style={{ marginTop: 12 }}>
                <StatusIcon status="reopened" /> {w.reopenedList}:{' '}
                {data.companies.reopenedNames.map((c, idx) => (
                  <span key={c.id}>
                    {idx > 0 ? ', ' : ''}
                    <Link to="/{-$lang}/$category/$id" params={{ lang: L, category: 'companies', id: c.id }} style={{ textDecoration: 'underline' }}>
                      {lang === 'bn' && c.nameBn ? c.nameBn : c.name}
                    </Link>
                  </span>
                ))}
              </p>
            )}
            <div className="ab-links">
              <Link to="/{-$lang}/$category" params={{ lang: L, category: 'companies' }} className="more">{w.allComps}<span className="chev">→</span></Link>
            </div>
          </div>
        )}
      </div>

      {view !== 'company' && (
        <div className="pn ab-mat-wrap" style={{ marginTop: 14 }}>
          <div className="ab-mat-hdr">
            <p className="lab">{w.matrixTitle} · {num(filtered.length, lang)}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <div className="seg" role="group" aria-label={w.matrixTitle}>
                <button type="button" aria-pressed={!showAllCountries} onClick={() => setShowAllCountries(false)}>{w.affectedOnly(affectedCount)}</button>
                <button type="button" aria-pressed={showAllCountries} onClick={() => setShowAllCountries(true)}>{w.allTracked(data.matrix.length)}</button>
              </div>
            </div>
          </div>
          <div className="filters" style={{ marginTop: 10 }}>
            <button type="button" className={`chip${region === 'all' ? ' on' : ''}`} style={{ margin: 0, padding: '6px 9px', fontSize: 12 }} onClick={() => setRegion('all')}>
              {w.allRegions}
            </button>
            {(['gulf', 'europe', 'asia', 'americas_africa'] as const).map((rk) => (
              <button key={rk} type="button" className={`chip${region === rk ? ' on' : ''}`} style={{ margin: 0, padding: '6px 9px', fontSize: 12 }} onClick={() => setRegion(region === rk ? 'all' : rk)}>
                {regionLabels[lang][rk]}
              </button>
            ))}
          </div>
          <div className="ab-mat" style={{ marginTop: 6 }}>
            {filtered.map((r) => (
              <div key={r.code} className="ab-mrow">
                {r.affected ? (
                  <Link to="/{-$lang}/in/$country" params={{ lang: L, country: countrySlug(r.code) }} className="ab-cname tap">
                    <Flag code={r.code} />
                    <span className="nm">{r.name[lang]}</span>
                  </Link>
                ) : (
                  <Link to="/{-$lang}/check" params={{ lang: L }} search={{ c: r.code, p: 'visit' }} className="ab-cname tap">
                    <Flag code={r.code} />
                    <span className="nm">{r.name[lang]}</span>
                  </Link>
                )}
                <div className="ab-pills">
                  {(view === 'all' || view === 'study') && (
                    <Link
                      to="/{-$lang}/check"
                      params={{ lang: L }}
                      search={{ c: r.code, p: 'study' }}
                      className={`ab-pill s-${r.study}`}
                      title={`${r.name[lang]} · ${w.colStudy}: ${statusLabel[lang][r.study]}`}
                    >
                      <StatusIcon status={r.study} />
                      <span>{w.colStudy}: {r.studyUnis > 0 ? `${w.unisTag(r.studyUnis)} · ${statusLabel[lang][r.study]}` : statusLabel[lang][r.study]}</span>
                    </Link>
                  )}
                  {(view === 'all' || view === 'travel') && (
                    <Link
                      to="/{-$lang}/check"
                      params={{ lang: L }}
                      search={{ c: r.code, p: 'visit' }}
                      className={`ab-pill s-${r.visit}`}
                      title={`${r.name[lang]} · ${w.colTravel}: ${statusLabel[lang][r.visit]}`}
                    >
                      <StatusIcon status={r.visit} />
                      <span>{w.colTravel}: {statusLabel[lang][r.visit]}</span>
                    </Link>
                  )}
                  {view === 'all' && r.work !== 'none' && (
                    <Link
                      to="/{-$lang}/check"
                      params={{ lang: L }}
                      search={{ c: r.code, p: 'work' }}
                      className={`ab-pill s-${r.work}`}
                      title={`${r.name[lang]} · ${w.colWork}: ${statusLabel[lang][r.work]}`}
                    >
                      <StatusIcon status={r.work} />
                      <span>{w.colWork}: {statusLabel[lang][r.work]}</span>
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

/** Category-page visual breakdown for /universities: country chart (filters list), degree levels & student visas. */
export function StudyBreakdown({
  data,
  lang,
  selectedCountry,
  onSelectCountry,
}: {
  data: StudyBreakdownData
  lang: Lang
  selectedCountry: string | null
  onSelectCountry: (code: string | null) => void
}) {
  const w = words[lang]
  const L = langParam(lang)
  const max = Math.max(1, ...data.byCountry.map((c) => c.total))
  return (
    <div className="dgrid" style={{ marginTop: 16 }}>
      <div className="pn ab-card">
        <div className="ab-top" style={{ marginBottom: 8 }}>
          <p className="lab">{w.byCountryTitle}</p>
          {selectedCountry && (
            <button type="button" className="chip on" style={{ margin: 0, padding: '5px 8px', fontSize: 11 }} onClick={() => onSelectCountry(null)}>
              {w.allCountries} ×
            </button>
          )}
        </div>
        <div className="ab-cchart">
          {data.byCountry.map((c) => {
            const on = selectedCountry === c.code
            return (
              <button
                key={c.code}
                type="button"
                className={`ab-crow${on ? ' on' : ''}`}
                aria-pressed={on}
                onClick={() => onSelectCountry(on ? null : c.code)}
              >
                <span className="ab-clab"><Flag code={c.code} /> <span>{c.name[lang]}</span></span>
                <span className="ab-cbar-wrap">
                  <span style={{ width: `${Math.max(8, Math.round((c.total / max) * 100))}%`, display: 'block' }}>
                    <Bar counts={c.counts} />
                  </span>
                </span>
                <b className="an">{num(c.active, lang)}</b>
              </button>
            )
          })}
        </div>
      </div>

      <div className="pn ab-card">
        <p className="lab">{w.byDegree}</p>
        <div className="ab-lvls" style={{ marginTop: 8 }}>
          {data.byLevel.map((lv) => (
            <div key={lv.row} className="ab-lvl">
              <span className="lab">{rowLabel[lang][lv.row]}</span>
              <Bar counts={lv.counts} label={`${rowLabel[lang][lv.row]}: ${activeCount(lv.counts)}`} />
              <b className="an">{num(activeCount(lv.counts), lang)}</b>
            </div>
          ))}
        </div>

        {data.studentVisas.length > 0 && (
          <>
            <p className="lab" style={{ marginTop: 16 }}>{w.studentVisasTitle}</p>
            <div style={{ marginTop: 6 }}>
              {data.studentVisas.map((sv) => (
                <Link key={sv.id} to="/{-$lang}/$category/$id" params={{ lang: L, category: 'countries', id: sv.id }} className="row tap">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <Flag code={sv.code} />
                    <span className="nm">{sv.name[lang]}</span>
                  </span>
                  <span className="st"><StatusIcon status={sv.status} /> {statusLabel[lang][sv.status]}</span>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/** Category-page visual breakdown for /tourism: entry vs transit split + Bangladesh passport visa-free/VoA/eVisa access. */
export function TravelBreakdown({ data, lang }: { data: TravelBreakdownData; lang: Lang }) {
  const w = words[lang]
  const pp = data.passport
  const accessTitle = { 'visa-free': w.vf, voa: w.voa, evisa: w.evisa } as const
  const totalAccess = pp ? pp.groups.reduce((n, g) => n + g.items.length, 0) : 0
  return (
    <div className="dgrid" style={{ marginTop: 16 }}>
      <div className="pn ab-card">
        <p className="lab">{w.entryTransit}</p>
        <div className="ab-lvls" style={{ marginTop: 10 }}>
          {data.byRow.map((r) => (
            <div key={r.row} className="ab-lvl">
              <span className="lab">{rowLabel[lang][r.row]}</span>
              <Bar counts={r.counts} label={`${rowLabel[lang][r.row]}: ${activeCount(r.counts)}`} />
              <b className="an">{num(activeCount(r.counts), lang)}</b>
            </div>
          ))}
        </div>
      </div>

      {pp && (
        <div className="pn ab-card">
          <p className="lab">{w.passportHeading} · {num(totalAccess, lang)}</p>
          <div className="ab-ppbar" style={{ marginTop: 10 }} role="img" aria-label={w.passportBar(totalAccess)}>
            {pp.groups.map((g) => (
              <i key={g.access} className={g.access === 'visa-free' ? 'vf' : g.access === 'voa' ? 'voa' : 'ev'} style={{ flex: g.items.length }} />
            ))}
          </div>
          <p className="lab legend" style={{ marginTop: 6 }}>
            {pp.groups.map((g) => (
              <span key={g.access}>
                <i className={g.access === 'visa-free' ? 'reopened' : g.access === 'voa' ? 'restricted' : ''} />
                {num(g.items.length, lang)} {accessTitle[g.access]}
              </span>
            ))}
          </p>
          <p className="lab" style={{ marginTop: 8, opacity: 0.9 }}>{w.passportNote(pp.retrieved)}</p>
          <div className="ab-vf-groups">
            {pp.groups.map((g) => (
              <details key={g.access} className="hb-fold ab-vf-det">
                <summary className="row tap" style={{ cursor: 'pointer' }}>
                  <span style={{ fontWeight: 800 }}>{accessTitle[g.access]}</span>
                  <span className="lab">{w.showList(g.items.length)} ▾</span>
                </summary>
                <div className="ab-vf-grid">
                  {g.items.map((d) => (
                    <span key={d.country} className={`ab-vf-item${d.restricted ? ' warn' : ''}`} title={d.restricted ? `${d.name} — ${w.warningNote}` : d.name}>
                      <Flag code={d.country} />
                      <span>{lang === 'bn' ? d.nameBn : d.name}</span>
                      {d.days ? <small>{w.days(d.days)}</small> : null}
                      {d.restricted ? <StatusIcon status={d.restricted} /> : null}
                    </span>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/** Category-page interactive visual breakdown for /companies, /countries, /cities, and /publications. */
export function CategoryBreakdown({
  category,
  data,
  lang,
  selectedRow,
  onSelectRow,
  selectedRegion,
  onSelectRegion,
  selectedCountry,
  onSelectCountry,
}: {
  category: Category
  data: RowBreakdownData
  lang: Lang
  selectedRow: Row | null
  onSelectRow: (r: Row | null) => void
  selectedRegion: RegionKey | null
  onSelectRegion: (r: RegionKey | null) => void
  selectedCountry: string | null
  onSelectCountry: (c: string | null) => void
}) {
  const w = words[lang]
  const hasSide = !!(data.byRegion || data.byCountry)
  return (
    <div className={hasSide ? 'dgrid' : undefined} style={{ marginTop: 16 }}>
      <div className="pn ab-card">
        <div className="ab-top" style={{ marginBottom: 8 }}>
          <p className="lab">{w.rowFilterTitle[category]}</p>
          {selectedRow && (
            <button type="button" className="chip on" style={{ margin: 0, padding: '5px 8px', fontSize: 11 }} onClick={() => onSelectRow(null)}>
              {w.clear}
            </button>
          )}
        </div>
        <div className="ab-cchart">
          {data.byRow.map((r) => {
            const on = selectedRow === r.row
            const act = activeCount(r.counts)
            return (
              <button
                key={r.row}
                type="button"
                className={`ab-crow${on ? ' on' : ''}`}
                aria-pressed={on}
                onClick={() => onSelectRow(on ? null : r.row)}
              >
                <span className="ab-clab">{rowLabel[lang][r.row]}</span>
                <span className="ab-cbar-wrap"><Bar counts={r.counts} label={`${rowLabel[lang][r.row]}: ${act}`} /></span>
                <b className="an">{num(act, lang)}</b>
              </button>
            )
          })}
        </div>
      </div>

      {data.byRegion && (
        <div className="pn ab-card">
          <div className="ab-top" style={{ marginBottom: 8 }}>
            <p className="lab">{w.regionFilterTitle}</p>
            {selectedRegion && (
              <button type="button" className="chip on" style={{ margin: 0, padding: '5px 8px', fontSize: 11 }} onClick={() => onSelectRegion(null)}>
                {w.clear}
              </button>
            )}
          </div>
          <div className="ab-cchart">
            {data.byRegion.map((rg) => {
              const on = selectedRegion === rg.region
              return (
                <button
                  key={rg.region}
                  type="button"
                  className={`ab-crow${on ? ' on' : ''}`}
                  aria-pressed={on}
                  onClick={() => onSelectRegion(on ? null : rg.region)}
                >
                  <span className="ab-clab">{regionLabels[lang][rg.region]}</span>
                  <span className="ab-cbar-wrap"><Bar counts={rg.counts} label={`${regionLabels[lang][rg.region]}: ${rg.active}`} /></span>
                  <b className="an">{num(rg.active, lang)}</b>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {data.byCountry && (
        <div className="pn ab-card">
          <div className="ab-top" style={{ marginBottom: 8 }}>
            <p className="lab">{w.cityCountryTitle}</p>
            {selectedCountry && (
              <button type="button" className="chip on" style={{ margin: 0, padding: '5px 8px', fontSize: 11 }} onClick={() => onSelectCountry(null)}>
                {w.clear}
              </button>
            )}
          </div>
          <div className="ab-cchart">
            {data.byCountry.slice(0, 12).map((c) => {
              const on = selectedCountry === c.code
              return (
                <button
                  key={c.code}
                  type="button"
                  className={`ab-crow${on ? ' on' : ''}`}
                  aria-pressed={on}
                  onClick={() => onSelectCountry(on ? null : c.code)}
                >
                  <span className="ab-clab"><Flag code={c.code} /> <span>{c.name[lang]}</span></span>
                  <span className="ab-cbar-wrap"><Bar counts={c.counts} label={`${c.name[lang]}: ${c.active}`} /></span>
                  <b className="an">{num(c.active, lang)}</b>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
