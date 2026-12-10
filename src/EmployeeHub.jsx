// src/EmployeeHub.jsx
import React from 'react'
import { EMPLOYEE_HANDBOOK, LABOR_COMPLIANCE_LINKS } from './employeeLinksConfig'

export default function EmployeeHub({ onBack }) {
  return (
    <div className="w-full min-h-screen bg-stone-100 p-3 sm:p-6 text-stone-800">
      <div className="w-full max-w-3xl mx-auto space-y-4">
        {/* MATCHED HEADER */}
        <header className="rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-b-4 border-red-700">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <img
                src="/icon-192.png"
                alt="Hot Chicken Mama Logo"
                className="h-12 w-12 shrink-0 rounded-xl object-cover"
              />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-red-600">
                  Yardbird 1 Corp · Hot Chicken Mama
                </p>
                <h1 className="text-xl font-bold tracking-wide">Employee &amp; Labor Hub</h1>
              </div>
            </div>

            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="shrink-0 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-bold text-stone-200 transition hover:bg-zinc-700 cursor-pointer"
              >
                ← Back to Hub
              </button>
            )}
          </div>
        </header>

        {/* PRIMARY SECTION: EMPLOYEE HANDBOOK */}
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                Company Policy
              </p>
              <h2 className="text-base font-bold text-zinc-900">Official Employee Handbook</h2>
            </div>
            <span className="rounded-full bg-stone-100 border border-stone-300 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-zinc-700">
              {EMPLOYEE_HANDBOOK.version}
            </span>
          </div>

          <a
            href={EMPLOYEE_HANDBOOK.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-l-4 border-red-700 transition hover:bg-zinc-800 active:scale-[0.99] space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-red-950/80 border border-red-800/50 text-red-300">
                PDF Document
              </span>
              <span className="text-xs font-bold text-red-400">Open PDF ↗</span>
            </div>
            <h3 className="text-base font-bold text-stone-100">{EMPLOYEE_HANDBOOK.title}</h3>
            <p className="text-xs text-stone-400 leading-relaxed">{EMPLOYEE_HANDBOOK.subtitle}</p>
          </a>
        </section>

        {/* SECONDARY SECTION: NY STATE & FEDERAL COMPLIANCE LINKS */}
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                Required Notices &amp; Reference
              </p>
              <h2 className="text-base font-bold text-zinc-900">
                NY State &amp; Federal Labor Resources
              </h2>
            </div>
            <span className="rounded-full bg-stone-100 border border-stone-300 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-zinc-700">
              {LABOR_COMPLIANCE_LINKS.length} Links
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {LABOR_COMPLIANCE_LINKS.map((item) => {
              const isNY = item.tone === 'red'
              return (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={[
                    'flex flex-col justify-between rounded-2xl bg-zinc-900 p-4 text-stone-100 shadow-md border-l-4 transition hover:bg-zinc-800 active:scale-[0.99] space-y-2',
                    isNY ? 'border-red-700' : 'border-amber-500',
                  ].join(' ')}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={[
                          'rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider',
                          isNY
                            ? 'bg-red-950/80 border border-red-800/50 text-red-300'
                            : 'bg-amber-500/20 border border-amber-400/40 text-amber-300',
                        ].join(' ')}
                      >
                        {item.jurisdiction}
                      </span>
                      <span
                        className={[
                          'text-xs font-bold',
                          isNY ? 'text-red-400' : 'text-amber-400',
                        ].join(' ')}
                      >
                        Open ↗
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-stone-100">{item.title}</h3>
                    <p className="text-xs text-stone-400 leading-relaxed">{item.description}</p>
                  </div>
                </a>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}