// The game date: everybody reads it, only the GM can change a world setting
Hooks.once("init", () => {
  game.settings.register("sf_vtt", "gameDate", {
    scope: "world",
    config: false,
    type: String,
    default: "",
    onChange: () => game.diceToolsButton?.showDate()
  });
});

class DiceToolsButton extends Application {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: "dice-tools-button",
      title: game.i18n.localize("SFVTT.Tools"),
      template: "systems/sf_vtt/templates/apps/utils-app-btn.html",
      popOut: true,
      resizable: false,
      width: 150,
      height: "auto",
      left: 100,
      bottom: 100
    });
  }

  async close(options) {
    return false; // Do nothing, app stays open
  }

  getData(options) {
    const data = super.getData(options);
    data.isGM = game.user.isGM;
    return data;
  }

  /** "2026-03-14" as readable text; empty if there is no date. */
  static formatDate(iso, style) {
    const date = new Date(`${iso}T00:00:00Z`);
    if (!iso || Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString(game.i18n.lang, { timeZone: "UTC", ...style });
  }

  /** Writes the stored date into the open window, without rendering it again. */
  showDate(html = this.element) {
    if (!html) return;
    const iso = game.settings.get("sf_vtt", "gameDate");

    const input = html.find("input.launcher-date");
    // Assigning while the GM types would move the cursor
    if (game.user.isGM && input.val() !== iso) input.val(iso);

    const text = DiceToolsButton.formatDate(iso, { dateStyle: "medium" });
    const label = html.find("div.launcher-date");
    label.text(text);
    label.attr("title", DiceToolsButton.formatDate(iso, { dateStyle: "full" }));
    label.toggle(!!text);
  }

  activateListeners(html) {
    super.activateListeners(html);

    this.showDate(html);
    html.find("input.launcher-date").on("change", ev => {
      const value = ev.currentTarget.value;
      // While a year is typed the field reports 0002, 0020, ...: wait for all four digits
      if (value && Number(value.split("-")[0]) < 1000) return;
      game.settings.set("sf_vtt", "gameDate", value);
    });

    html.find("button").click(() => {
      if (!game.diceTools) {
        game.diceTools = new DiceTools();
      } 
      game.diceTools.render(true);
    });
  }
}
