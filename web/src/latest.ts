/**
 * Refreshes can overlap (a resume and a send). Each call returns a check that is true only while no newer
 * call has started, so a slow older answer can't replace a newer one.
 */
export function latestOnly(): () => () => boolean {
  let newest = 0
  return () => {
    const mine = ++newest
    return () => mine === newest
  }
}
