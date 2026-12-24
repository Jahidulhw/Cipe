// One cut, on the first wave. The encounter owns the countdown. Her story
// has its own music, and says how the day breaks.
export function turn({ look, sounds }, how = null) {
  if (!how) sounds.hunt()
  look.corrupt(how ?? {})
}
