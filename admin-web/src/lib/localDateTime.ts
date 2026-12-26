// The API speaks UTC ISO timestamps; date-time fields use yyyy-mm-ddThh:mm in the admin's own time zone.
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
