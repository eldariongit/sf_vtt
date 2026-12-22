import { captureViewState, restoreViewState } from "./viewState.js";
import { comboActions, combosOf } from "./comboSupport.js";
import { bindItemDrag, dropSortedItem } from "./itemSorting.js";
import { backgroundActions, bindBackgroundLevels, refuseBackgroundDrop } from "./backgroundActions.js";
import { BACKGROUND_TYPE, backgroundRows } from "../objects/backgrounds.js";
import { maneuverActions, maneuversOf } from "./maneuverSupport.js";

const api = foundry.applications.api;
const sheets = foundry.applications.sheets;

export default class sfCharacterSheet extends api.HandlebarsApplicationMixin(sheets.ActorSheetV2) {
    sheetContext = {};

    static DEFAULT_OPTIONS = {
        tag: "form",
        classes: [ "sf_vtt", "sheet", "actor", "characterSheet"],
        actions: {
            ...backgroundActions,
            ...maneuverActions,
            ...comboActions
        },
        form: {
            submitOnChange: true,
            closeOnSubmit: false
        },
        position: {
            width: 650
        }
    }

    static PARTS = {
        header: {
            template: "systems/sf_vtt/templates/sheets/character/header.hbs"
        },
        main:  {
            template: "systems/sf_vtt/templates/sheets/character/main.hbs"
        }
    }

    /** @override */
    static get defaultOptions() {
        return mergeObject(super.defaultOptions, DEFAULT_OPTIONS);
    }

    get title() {
        return this.actor.name;
    }

    /** @Override */
    _configureRenderOptions(options) {
        super._configureRenderOptions(options);

        if (this.document.limited) {
            options.parts = [ "header" ];
        } else {
            options.parts = [ "header", "main" ];
        }
    }

    /** @Override */
    async _prepareContext(options) {
        /** This creates the basic Datamodel which is used to put the HTML together with Handlebars with Data. */
        const baseData = await super._prepareContext(options);

        const context =  {
            // general values
            editable: baseData.editable,
            isGM: baseData.user.isGM,
            actor: baseData.document,
            owner: baseData.document.isOwner,
            system: baseData.document.system,
            effects: baseData.document.effects,
            items: baseData.document.items,
            backgrounds: backgroundRows(baseData.document.items.filter(i => i.type === BACKGROUND_TYPE)),
            maneuverItems: maneuversOf(baseData.document),
            comboItems: combosOf(baseData.document),
            backgroundDots: false,
            backgroundsUnlocked: baseData.editable && !!this._backgroundsUnlocked,
            config: CONFIG.SFVTT
        }

        this.sheetContext = context;
        return context;
    }

    /** @Override */
    async _onDropItem(event, item) {
        // Maneuvers and combos have their own order; everything else is Foundry's
        if (refuseBackgroundDrop(this, item)) return;
        if (await dropSortedItem(this, event, item)) return;
        return super._onDropItem(event, item);
    }

    /** @Override */
    async _preRender(context, options) {
        await super._preRender(context, options);
        this._viewState = captureViewState(this.element);
    }

    /** @Override */
    async _onRender(context, options) {
        // Foundry binds drag and drop here (and locks fields of read-only sheets)
        await super._onRender(context, options);
        bindItemDrag(this);
        bindBackgroundLevels(this);

        const tabs = new foundry.applications.ux.Tabs({
            navSelector: ".tabs", contentSelector: ".content", initial: "tab1"
        });
        tabs.bind(this.element);

        const itemQuantities = this.element.querySelectorAll('.tabs .item')
        for (const input of itemQuantities) {
            // keep in mind that if your callback is a named function instead of an arrow function expression
            // you'll need to use `bind(this)` to maintain context
            input.addEventListener("click", (e) => {
                //e.preventDefault();
                //e.stopImmediatePropagation();
                const tabName = $(e.currentTarget).data('tab');
                if (tabName) {
                    this._activeTab = tabName;
                    sessionStorage.setItem(this._tabStorageKey, tabName);
                }
            })
        }

        // Restore active tab after rendering
        this._restoreActiveTab();
        restoreViewState(this.element, this._viewState);
    }

    get _tabStorageKey() {
        return `activeTab-${this.actor.id}`;
    }

    /** Chosen per character on the settings tab. */
    get _remembersTab() {
        return !!this.actor.system.settings.restoreTab?.value;
    }

    /** @Override */
    _onClose(options) {
        super._onClose(options);
        this._backgroundsUnlocked = false;
        // Foundry reuses the sheet instance, so it has to forget the tab itself
        if (!this._remembersTab) this._activeTab = undefined;
    }

    _restoreActiveTab() {
        // In memory while the sheet lives, in sessionStorage across page reloads
        const tabName = this._activeTab || (this._remembersTab ? sessionStorage.getItem(this._tabStorageKey) : null);
        if (!tabName) {
            return;
        }
        const tabs = this.form.querySelector('.tabs');
        if (!tabs) {
            return;
        }
        const tabElement = tabs.querySelector(`[data-tab="${tabName}"]`);
        if (tabElement) {
            tabElement.click(); // Simulate tab click to switch
        }
    }
}