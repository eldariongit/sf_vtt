// Experience costs for raising a stat.

/** Cost of the single step from `rating` to `rating + 1`. */
const scaled = (low, high) => rating => rating < 5 ? low * rating : high * rating;
const orFlatFromZero = step => rating => rating === 0 ? 3 : step(rating);

export const EXPERIENCE_STATS = [
    { key: "attribute", min: 1, max: 8, step: scaled(4, 6) },
    { key: "ability", min: 0, max: 8, step: orFlatFromZero(scaled(2, 4)) },
    { key: "technique", min: 0, max: 8, step: orFlatFromZero(scaled(3, 5)) },
    { key: "chiWill", min: 1, max: 10, step: rating => rating },
    { key: "health", min: 1, max: 20, step: () => 4 }
].map(stat => ({ ...stat, currentMax: stat.max - 1 }));

const statByKey = key => EXPERIENCE_STATS.find(stat => stat.key === key);

/** Experience points from `current` to `wanted`, or null if the values are incomplete or out of range. */
export function experienceCost(key, current, wanted) {
    const stat = statByKey(key);
    if (current === "" || wanted === "") return null;
    const from = Number(current), to = Number(wanted);
    if (from < stat.min || from > stat.currentMax || to < from || to > stat.max) return null;

    let cost = 0;
    for (let rating = from; rating < to; rating++) cost += stat.step(rating);
    return cost;
}

/** Whether `text` may stand in a field while typing. Lower limits wait until the field is left. */
export const acceptsTyping = (text, max) => /^\d*$/.test(text) && Number(text) <= max;

/** The two values of a row after a field was left: nothing below the minimum or the current value. */
export function settleValues(key, current, wanted) {
    const { min } = statByKey(key);
    const atLeast = (text, limit) => text === "" ? "" : String(Math.max(Number(text), limit));
    const settled = atLeast(current, min);
    return { current: settled, wanted: atLeast(wanted, settled === "" ? min : Number(settled)) };
}
