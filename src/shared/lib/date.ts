/** Dates affichées à l'heure de Dakar (UTC+0), en français. */
const dayMonth = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  timeZone: 'Africa/Dakar',
});
const dayMonthYear = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Africa/Dakar',
});

/** « 12 décembre » */
export const formatDay = (iso: string) => dayMonth.format(new Date(iso));

/** « 12 décembre 2026 » */
export const formatDate = (iso: string) => dayMonthYear.format(new Date(iso));
