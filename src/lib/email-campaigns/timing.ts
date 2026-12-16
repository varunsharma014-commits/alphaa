// Send-time and frequency suggestion for the owner's email platform (pure). The owner confirms the
// time in their platform: I never schedule a send myself. Uses the owner's own best-time data when
// there is some (lib/calendar/best-time), else typical guidance by kind of business.
export type TimingInput = { businessType?: string | null; tz?: string | null; /** Hours (0-23, local) with the most opens or visits, best first, when known. */ ownBestHours?: number[]; ownBestDays?: number[]; audience?: "b2b" | "b2c" | null }
export type TimingAdvice = { day: string; hour: number; label: string; tz: string; basis: "your data" | "typical"; frequency: string; avoid: string[] }

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const B2B = /\b(consult|agency|software|saas|account|law|attorney|b2b|it |manag|financ|insurance|engineer)/i
const FOOD = /\b(restaurant|cafe|bakery|pizza|food|bar|catering|brewery)/i
const SERVICE = /\b(plumb|hvac|roof|electric|clean|landscap|repair|contractor|dental|dentist|clinic|salon|spa|vet|gym|fitness)/i

const hour12 = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? "am" : "pm"}`

export function suggestSendTime(i: TimingInput): TimingAdvice {
  const tz = i.tz || "the time zone of most of your customers"
  const t = i.businessType ?? ""
  const b2b = i.audience ? i.audience === "b2b" : B2B.test(t)
  let day = b2b ? 2 : 4, hour = b2b ? 10 : 10, basis: TimingAdvice["basis"] = "typical"
  if (FOOD.test(t)) { day = 4; hour = 10 }       // Thursday before the weekend
  else if (SERVICE.test(t)) { day = 2; hour = 9 } // Tuesday morning, people plan the week
  if (i.ownBestDays?.length) { day = i.ownBestDays[0]; basis = "your data" }
  if (i.ownBestHours?.length) { hour = i.ownBestHours[0]; basis = "your data" }
  const frequency = b2b ? "Every 2 to 4 weeks. Fewer, better emails beat a fixed weekly one." : FOOD.test(t) ? "Every 1 to 2 weeks, only when there is something on this week." : "About once every 4 weeks, more often only when there is a real reason (a date, a sale you chose, new work)."
  return {
    day: DAYS[day], hour, tz,
    label: `${DAYS[day]} around ${hour12(hour)}`,
    basis, frequency,
    avoid: ["Monday before 9am (the inbox is full)", "Friday after 2pm", "Right after another send: leave at least 5 days between emails"],
  }
}
