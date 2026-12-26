// Click actions of the circle sheet. `this` is the sheet; every block has its own lock.

import { clickedValue, usedPoints } from "../objects/circles.js";

const canChange = (sheet, block) => sheet.isEditable && !!sheet._unlockedBlocks?.has(block);
const valueAt = (actor, path) => Number(path.split(".").reduce((data, key) => data?.[key], actor)) || 0;

export const circleActions = {
    toggleCircleLock(event, target) {
        if (!this.isEditable) return;
        const unlocked = this._unlockedBlocks ??= new Set();
        const { block } = target.dataset;
        if (!unlocked.delete(block)) unlocked.add(block);
        this.render();
    },

    async setCircle(event, target) {
        const { block, path } = target.dataset;
        if (!canChange(this, block)) return;
        const value = clickedValue(valueAt(this.actor, path), Number(target.dataset.level));
        const changes = { [path]: value };
        // A new maximum of a resource keeps the used points
        const resource = path.match(/^system\.resources\.(\w+)\.total$/)?.[1];
        if (resource) {
            const used = usedPoints(this.actor.system.resources[resource]);
            changes[`system.resources.${resource}.current`] = Math.max(0, value - used);
        }
        await this.actor.update(changes);
    },

    async setBox(event, target) {
        const { block, key } = target.dataset;
        if (!canChange(this, block)) return;
        const level = Number(target.dataset.level);
        if (block === "resources") {
            const resource = this.actor.system.resources[key];
            const used = clickedValue(usedPoints(resource), level);
            await this.actor.update({ [`system.resources.${key}.current`]: Number(resource.total) - used });
        } else {
            const temp = clickedValue(Number(this.actor.system.renown[key].temp) || 0, level);
            await this.actor.update({ [`system.renown.${key}.temp`]: temp });
        }
    }
};
