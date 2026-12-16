import { maneuverOptions } from "../objects/maneuvers.js";

const api = foundry.applications.api;
const sheets = foundry.applications.sheets;

export default class sfManeuverSheet extends api.HandlebarsApplicationMixin(sheets.ItemSheetV2) {
    static DEFAULT_OPTIONS = {
        classes: [ "sf_vtt", "sheet", "item", "maneuverSheet"],
        form: {
            submitOnChange: true,
            closeOnSubmit: false
        },
        position: {
            width: 520
        }
    }

    static PARTS = {
        main:  {
            template: "systems/sf_vtt/templates/sheets/item/maneuver.hbs"
        }
    }

    /** @Override */
    async _prepareContext(options) {
        const baseData = await super._prepareContext(options);
        const item = baseData.document;
        return {
            item,
            system: item.system,
            options: maneuverOptions(item.system, key => game.i18n.localize(key))
        };
    }
}
