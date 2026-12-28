const amount = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "R1 412.93", the way South African shelf labels print it. */
export function rands(value: number): string {
  return `R${amount.format(value).replace(/,/g, "\u00a0")}`;
}

/** Splits an amount for the ticket, which prints cents small and raised. */
export function ticketParts(value: number): [string, string] {
  const [whole, cents] = rands(value).slice(1).split(".");
  return [whole, cents];
}

const day = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", year: "numeric" });
const month = new Intl.DateTimeFormat("en-ZA", { month: "short", year: "numeric" });

export const fullDate = (iso: string) => day.format(new Date(iso));
export const monthOf = (iso: string) => month.format(new Date(iso));
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const short = new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short", timeZone: "UTC" });
/** "3 Jan", from an ISO date without a time. */
export const dayOf = (date: string) => short.format(new Date(`${date}T00:00:00Z`)).replace(/^0/, "");
