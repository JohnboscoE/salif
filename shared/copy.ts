// Every sentence a user reads lives here, so a Hausa file can sit beside it later.
import type { State } from './types.ts'

export const STATE_LABEL: Record<State, string> = {
  in_stock: 'In stock',
  low: 'Running low',
  out: 'Out of stock',
  not_stocked: 'Not normally stocked here',
}

// How the state reads after "Reported …" or "Last reported …".
export const STATE_PHRASE: Record<State, string> = {
  in_stock: 'in stock',
  low: 'running low',
  out: 'out of stock',
  not_stocked: 'as not normally stocked',
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const copy = {
  noReport: 'No report yet',
  today: 'today',
  yesterday: 'yesterday',
  daysAgo: (n: number) => `${n} days ago`,
  fresh: (label: string, when: string) => `${label} — reported by the clinic ${when}`,
  stale: (phrase: string, when: string) => `Reported ${phrase} ${when} — may have changed`,
  history: (phrase: string, date: string) => `Not confirmed recently. Last reported ${phrase} on ${date}`,
}

/** Messages the API returns with an error code. */
export const apiError = {
  unknown_facility: 'There is no clinic with that ID.',
  unknown_item: 'There is no medicine with that ID.',
  not_found: 'There is nothing at this address.',
  method_not_allowed: 'This address does not accept that kind of request.',
  too_large: 'The request is too large.',
  invalid_report: 'Choose at least one medicine, with In stock, Running low or Out.',
  bad_code: "That code doesn't match this clinic.",
  too_many: 'Too many tries. Please wait and try again.',
  server_error: 'Something went wrong on the server. Try again in a minute.',
} as const
export type ApiErrorCode = keyof typeof apiError

/** USSD menu text. Every reply must stay within 182 characters. */
export const ussdText = {
  whichMedicine: 'Salif: which medicine?',
  whichWard: 'Which ward?',
  whichClinic: 'Which clinic?',
  wardUnknown: 'Ward not recorded',
  more: '0 More',
  notOnList: 'Sorry, that choice is not on the list. Please try again.',
  failed: 'Sorry, Salif is not working right now. Please try again later.',
} as const

/** Screen text for the web app. */
export const ui = {
  findTitle: 'Check before you travel',
  findIntro: 'What each public clinic in Chikun last reported about its medicines, and when.',
  chooseMedicine: 'Which medicine?',
  useLocation: 'Use my location',
  locating: 'Finding where you are…',
  locationFailed: 'Showing clinics by ward instead.',
  locationFar: 'You seem to be outside Chikun. Showing clinics by ward.',
  straightLine: 'Distances are in a straight line, not by road.',
  groupInStock: 'Reported in stock in the past 7 days',
  groupOther: 'Other clinics',
  wardUnknown: 'Ward not recorded',
  noneInStock: (medicine: string) => `No clinic has reported ${medicine.toLowerCase()} in stock in the past 7 days.`,
  approximate: 'approximate location',
  underKm: 'under 1 km',
  aboutKm: (n: number) => `about ${n} km`,
  inStraightLine: (distance: string) => `${distance} in a straight line`,
  allClinics: 'All clinics',
  medicine: 'Medicine',
  lastReport: 'Last report',
  ownReports: "These are the clinic's own reports. Nobody has checked the shelf. Stock can change the same day.",
  notConfirmed: 'Not confirmed recently',
  couldntLoad: "Couldn't load stock reports",
  loading: 'Loading stock reports…',
  tryAgain: 'Try again',
  offline: (when: string) => `You're offline. Showing what was saved on ${when}.`,
  clockWrong: "Your phone's date looks wrong. Ages may be off.",
  unknownClinic: 'There is no clinic with that ID.',
  aboutLink: 'About Salif and its limits',
  aboutTitle: 'About Salif',
  aboutBody: [
    'Salif shows what each public primary health clinic in Chikun Local Government Area, Kaduna State, last reported about 8 essential medicines, and how long ago it reported.',
    'Reports come from clinic staff, or from phone calls to the clinic. Nobody checks the shelf, and stock can change the same day. An old report is shown with its date so you can judge it yourself.',
    'Salif is for someone who already knows which medicine they need. It answers where you can get it, not what you should take. It does not dispense or reserve anything: you still collect at the clinic, and several people acting on the same report can empty a shelf between them.',
    'Oxytocin, magnesium sulphate and misoprostol are given by clinic staff during delivery, not collected at a counter. They show whether a clinic is equipped for a safe delivery.',
    'Salif does not give medical advice. In an emergency, go to the nearest hospital.',
  ],
  workHere: 'Work at this clinic?',
  updateStock: 'Update stock',
  tryIt: 'Try it',
  tryItHint: 'See the form in practice mode. Nothing is saved.',
  reportTitle: 'Update stock',
  practiceBanner: 'Practice. Nothing will be saved.',
  practiceHint: 'Use the code PRACTICE.',
  formIntro: 'Choose what is on the shelf now. Leave a medicine blank if you are not sure.',
  formStates: { in_stock: 'In stock', low: 'Running low', out: 'Out' },
  codeLabel: 'Clinic code',
  codeHint: 'The 8-character code the Salif team gave your clinic.',
  send: 'Send',
  sending: 'Sending…',
  chooseOne: 'Choose at least one medicine.',
  sentTitle: 'Sent',
  sent: (n: number) => `${n} ${n === 1 ? 'medicine' : 'medicines'} updated. Thank you.`,
  sentPracticeTitle: 'Practice only',
  sentPractice: 'Nothing was saved.',
  backToClinic: 'Back to the clinic',
  notSentOffline: "Not sent. You're offline.",
  notSentServer: 'Not sent. Something went wrong on the server. Try again in a minute.',
  ussdTitle: 'USSD simulator',
  ussdLabel: 'Simulator. This is not a live phone code.',
  ussdIntro: 'This is how Salif works on a phone without data: one short menu at a time.',
  ussdReply: 'Your answer',
  ussdSend: 'Send',
  ussdWaiting: 'Waiting for the reply',
  ussdRestart: 'Start again',
  ussdLink: 'Try the USSD simulator (for phones without data)',
  ussdOffline: "Couldn't reach Salif. Check your connection and start again.",
  demoCode: (code: string) => `Demo site: the code for Sample Clinic North is ${code}.`,
  demoBanner: 'Demo data. Sample clinics and made-up reports.',
  credit: 'Clinic names and locations: GRID3 Nigeria Health Facilities, version 4.0 (October 2026). Some locations are approximate.',
  creditLink: 'GRID3',
} as const
