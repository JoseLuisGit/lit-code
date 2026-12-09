import type { CronExample } from '../types/cron'

/** Suggested expressions shown as chips under the input. */
export const cronExamples: CronExample[] = [
  { id: 'every-15-min', label: 'Every 15 minutes', expression: '*/15 * * * *' },
  { id: 'daily-macro', label: 'Every day at midnight', expression: '@daily' },
  { id: 'hourly-macro', label: 'Every hour', expression: '@hourly' },
  { id: 'daily-0830', label: 'Every day at 08:30', expression: '30 8 * * *' },
  { id: 'every-6-hours', label: 'Every 6 hours', expression: '0 */6 * * *' },
  { id: 'weekday-hours', label: 'Hourly on weekdays, 9 to 17', expression: '0 9-17 * * 1-5' },
  { id: 'monthly', label: 'First day of each month', expression: '0 12 1 * *' },
  { id: 'january-first', label: 'January 1st at midnight', expression: '0 0 1 1 *' },
  { id: 'first-or-monday', label: '1st of the month or Mondays', expression: '0 0 1 * 1' },
]