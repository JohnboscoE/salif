// A small drawing of the medicine's form (vial, syringe, tablet, capsule, sachet), so the chosen one is quicker to spot.
const VIAL = 'M9 3h6M8 6h8v13a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2ZM10 3v3M14 3v3M8 11h8'
const SYRINGE = 'M15 3l6 6M18 6l-2.5 2.5M15.5 8.5l-9 9H4v-2.5l9-9ZM9 12l2 2M11.5 9.5l2 2M4 20l-1.5 1.5'
// Tablets as a blister pack: a round tablet with a line through it reads as a "not allowed" sign.
const TABLET = 'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM7 8.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0ZM13 8.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0ZM7 15.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0ZM13 15.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0Z'
const CAPSULE = 'M10.5 20.5a4.95 4.95 0 0 1-7-7l6-6a4.95 4.95 0 0 1 7 7ZM8.5 8.5l7 7'
const SACHET = 'M6 3h12l-1 4H7ZM7 7h10v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2ZM10 14h4M12 12v4'

export const MED_ICON: Record<string, string> = {
  oxytocin: VIAL,
  magnesium_sulphate: VIAL,
  misoprostol: TABLET,
  iron_folic_acid: TABLET,
  tetanus_vaccine: SYRINGE,
  ors_zinc: SACHET,
  paracetamol: TABLET,
  amoxicillin: CAPSULE,
}

/** The drawing on a pale tile. Not used in the medicine buttons on Find: there it adds two rows and pushes the clinics down. */
export function MedIcon({ item }: { item: string }) {
  return (
    <span className="med-tile" aria-hidden="true">
      <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={MED_ICON[item] ?? TABLET} />
      </svg>
    </span>
  )
}
