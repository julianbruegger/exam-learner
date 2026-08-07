export type ExamMeta = {
  code: string       // URL slug, e.g. "sc-100"
  label: string      // display label, e.g. "SC-100"
  name: string       // full exam name
  provider: string   // e.g. "microsoft"
}

export const EXAMS: ExamMeta[] = [
  {
    code: 'sc-100',
    label: 'SC-100',
    name: 'Microsoft Cybersecurity Architect',
    provider: 'microsoft',
  },
  {
    code: 'az-400',
    label: 'AZ-400',
    name: 'Azure DevOps Engineer Expert',
    provider: 'microsoft',
  },
  {
    code: 'sc-200',
    label: 'SC-200',
    name: 'Microsoft Security Operations Analyst',
    provider: 'microsoft',
  },
  {
    code: 'sc-400',
    label: 'SC-400',
    name: 'Microsoft Information Protection Administrator',
    provider: 'microsoft',
  },
  {
    code: '1y0-312',
    label: '1Y0-312',
    name: 'Citrix Virtual Apps and Desktops 7 Advanced Administration',
    provider: 'citrix',
  },
  {
    code: 'az-900',
    label: 'AZ-900',
    name: 'Microsoft Azure Fundamentals',
    provider: 'microsoft',
  },
]
