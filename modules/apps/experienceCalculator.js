// Small window that shows the experience points needed to raise a stat.
import { EXPERIENCE_STATS, experienceCost, settleValues, acceptsTyping } from "../objects/experience.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export default class ExperienceCalculator extends HandlebarsApplicationMixin(ApplicationV2) {
    static #instance;

    static DEFAULT_OPTIONS = {
        id: "sfvtt-experience-calculator",
        classes: ["experienceCalculator"],
        window: { title: "SFVTT.Experience.Title" },
        position: { width: 440, height: "auto" }
    };

    static PARTS = {
        main: { template: "systems/sf_vtt/templates/apps/experience-calculator.hbs" }
    };

    /** Shows the window. An open one is only brought to the front, so typed values survive. */
    static open() {
        const app = ExperienceCalculator.#instance ??= new ExperienceCalculator();
        if (app.rendered) app.bringToFront();
        else app.render({ force: true });
        return app;
    }

    async _prepareContext() {
        return { stats: EXPERIENCE_STATS };
    }

    async _onRender(context, options) {
        await super._onRender(context, options);
        for (const row of this.element.querySelectorAll(".xp-row[data-stat]")) this.#bindRow(row);
    }

    #bindRow(row) {
        const stat = EXPERIENCE_STATS.find(s => s.key === row.dataset.stat);
        const current = row.querySelector(".xp-current");
        const wanted = row.querySelector(".xp-wanted");
        const output = row.querySelector(".xp-cost");
        const showCost = () => {
            output.textContent = String(experienceCost(stat.key, current.value, wanted.value) ?? "–");
        };

        for (const [input, max] of [[current, stat.currentMax], [wanted, stat.max]]) {
            input.dataset.accepted = input.value;
            input.addEventListener("input", () => {
                if (acceptsTyping(input.value, max)) input.dataset.accepted = input.value;
                else input.value = input.dataset.accepted;
                showCost();
            });
            input.addEventListener("change", () => {
                const settled = settleValues(stat.key, current.value, wanted.value);
                current.value = current.dataset.accepted = settled.current;
                wanted.value = wanted.dataset.accepted = settled.wanted;
                showCost();
            });
        }
    }
}
