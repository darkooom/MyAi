/** Everything the page may ask the helper, besides hello. */

/** @param homeNet allow addresses in the home network (tests and development only) */
export function routes({ homeNet = false } = {}) {
  void homeNet;
  return [];
}
