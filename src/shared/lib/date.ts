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

const dayTime = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Africa/Dakar',
});
const shortDay = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'Africa/Dakar',
});

/** « mardi 18 novembre à 15:00 » */
export const formatDayTime = (iso: string) => dayTime.format(new Date(iso));

/** « 18 nov. » */
export const formatShortDay = (iso: string) => shortDay.format(new Date(iso));
