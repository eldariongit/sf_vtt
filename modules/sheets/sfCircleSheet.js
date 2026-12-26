import sfCharacterSheet from "./sfCharacterSheet.js";
import { circleActions } from "./circleActions.js";
import {
    BLOCKS, CIRCLE_GROUPS, abilityColumns, attributeColumns, renownTracks, resourceTracks, techniqueColumns
} from "../objects/circles.js";

/** The Fighter sheet with circles instead of digits. Same data, so both sheets can be swapped at any time. */
export default class sfCircleSheet extends sfCharacterSheet {
    static DEFAULT_OPTIONS = {
        classes: [ "circleSheet" ],
        actions: {
            ...sfCharacterSheet.DEFAULT_OPTIONS.actions,
            ...circleActions
        },
        position: {
            width: 860
        }
    }

    /** @Override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);
        const system = context.system;
        const unlocked = context.editable ? (this._unlockedBlocks ?? new Set()) : new Set();

        Object.assign(context, {
            circleView: true,
            backgroundDots: true,
            attributeColumns: attributeColumns(system, unlocked),
            abilityColumns: abilityColumns(system, unlocked),
            techniqueColumns: techniqueColumns(system, unlocked),
            resourceTracks: resourceTracks(system, unlocked),
            renownTracks: renownTracks(system, unlocked),
            locks: Object.fromEntries(BLOCKS.map(block => [block, { block, unlocked: unlocked.has(block), editable: context.editable }])),
            circleSettings: CIRCLE_GROUPS.map(key => ({
                key,
                label: `SFVTT.Circles.Group.${key}`,
                eight: Number(system.circles?.[key]) === 8
            }))
        });
        return context;
    }

    /** @Override */
    _onClose(options) {
        super._onClose(options);
        // Foundry reuses the sheet instance
        this._unlockedBlocks = undefined;
    }
}
