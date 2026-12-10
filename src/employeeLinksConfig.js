// src/employeeLinksConfig.js

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const BUCKET_NAME = 'employee-docs'
const HANDBOOK_FILENAME = 'employee-handbook.pdf'

export const EMPLOYEE_HANDBOOK = {
  title: 'HCM Employee Handbook',
  subtitle: 'Yardbird 1 Corp · Hot Chicken Mama — Policies, Conduct & Standards',
  version: 'v1.0',
  fileName: HANDBOOK_FILENAME,
  url: `${SUPABASE_URL}/storage/v1/object/public/${BUCKET_NAME}/${encodeURIComponent(HANDBOOK_FILENAME)}`,
}

export const LABOR_COMPLIANCE_LINKS = [
  {
    id: 'ny-minimum-wage',
    jurisdiction: 'NY State',
    tone: 'red',
    title: 'NYS Minimum Wage & Hospitality Tip Credits',
    description:
      'Long Island / Downstate hourly minimum wage rates, spread-of-hours pay, and food service worker rules.',
    url: 'https://dol.ny.gov/minimum-wage-0',
  },
  {
    id: 'ny-paid-sick-leave',
    jurisdiction: 'NY State',
    tone: 'red',
    title: 'New York Paid Sick Leave (NYPSL)',
    description:
      'Accrual rates, permitted uses, and employee protections under NYS Labor Law § 196-b.',
    url: 'https://www.ny.gov/programs/new-york-paid-sick-leave',
  },
  {
    id: 'ny-sexual-harassment',
    jurisdiction: 'NY State',
    tone: 'red',
    title: 'NYS Combating Sexual Harassment in the Workplace',
    description:
      'Model workplace policy, complaint form, and mandatory annual training information.',
    url: 'https://www.ny.gov/combating-sexual-harassment-workplace/employers',
  },
  {
    id: 'ny-labor-posters',
    jurisdiction: 'NY State',
    tone: 'red',
    title: 'NYSDOL Mandatory Workplace Posters',
    description:
      'Digital copies of required New York State Department of Labor employee rights notices.',
    url: 'https://dol.ny.gov/posting-requirements-0',
  },
  {
    id: 'fed-flsa',
    jurisdiction: 'Federal',
    tone: 'amber',
    title: 'U.S. DOL Fair Labor Standards Act (FLSA) Restaurant Guide',
    description:
      'Federal overtime, youth employment rules, and food service recordkeeping standards (Fact Sheet #2).',
    url: 'https://www.dol.gov/agencies/whd/fact-sheets/2-flsa-restaurants',
  },
  {
    id: 'fed-osha',
    jurisdiction: 'Federal',
    tone: 'amber',
    title: 'OSHA Young Worker & Restaurant Safety Rights',
    description:
      'Federal workplace safety rights, hazard reporting, and kitchen equipment protections.',
    url: 'https://www.osha.gov/young-workers',
  },
]