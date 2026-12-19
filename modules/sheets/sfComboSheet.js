import { comboChoices, comboSlots } from "../objects/combos.js";

const api = foundry.applications.api;
const sheets = foundry.applications.sheets;

export default class sfComboSheet extends api.HandlebarsApplicationMixin(sheets.ItemSheetV2) {
    static DEFAULT_OPTIONS = {
        classes: [ "sf_vtt", "sheet", "item", "comboSheet"],
        form: {
            submitOnChange: true,
            closeOnSubmit: false
        },
        position: {
            width: 420
        }
    }

    static PARTS = {
        main:  {
            template: "systems/sf_vtt/templates/sheets/item/combo.hbs"
        }
    }

    /** @Override */
    async _prepareContext(options) {
        const baseData = await super._prepareContext(options);
        const item = baseData.document;
        // Built on every opening, so it follows the character's techniques and maneuvers
        const choices = item.actor ? comboChoices(item.actor) : [];
        return {
            item,
            system: item.system,
            noActor: !item.actor,
            tooShort: [item.system.first, item.system.second, item.system.third].filter(Boolean).length < 2,
            slots: comboSlots(item.system, choices, key => game.i18n.localize(key))
        };
    }
}
