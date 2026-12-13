import { MAX_LEVEL } from "../objects/backgrounds.js";

const api = foundry.applications.api;
const sheets = foundry.applications.sheets;

export default class sfBackgroundSheet extends api.HandlebarsApplicationMixin(sheets.ItemSheetV2) {
    static DEFAULT_OPTIONS = {
        classes: [ "sf_vtt", "sheet", "item", "backgroundSheet"],
        form: {
            submitOnChange: true,
            closeOnSubmit: false
        },
        position: {
            width: 480
        }
    }

    static PARTS = {
        main:  {
            template: "systems/sf_vtt/templates/sheets/item/background.hbs"
        }
    }

    /** @Override */
    async _prepareContext(options) {
        const baseData = await super._prepareContext(options);
        const item = baseData.document;
        return {
            item,
            system: item.system,
            levels: Array.from({ length: MAX_LEVEL }, (_, i) => ({
                number: i + 1,
                key: `level${i + 1}`,
                description: item.system.descriptions?.[`level${i + 1}`] ?? ""
            }))
        };
    }
}
