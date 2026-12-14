class DiceTools extends Application {
  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: "dice-tools",
      title: game.i18n.localize("SFVTT.Tools"),
      template: "systems/sf_vtt/templates/apps/utils-app.html",
      width: 320,
      height: "auto",
      tabs: [{ navSelector: ".tabs", contentSelector: ".content", initial: "roller" }]
    });
  }

  // Send GM flag to template
  getData(options) {
    const data = super.getData(options);
    data.isGM = game.user.isGM;
    return data;
  }

  activateListeners(html) {
    super.activateListeners(html);
    
    // Store html reference for hook access
    this._html = html;
    
    // Update resource displays when the app opens or re-renders
    this.updateResourceDisplays(html);

    // ...and whenever another token is selected or a selected one changes
    this.followSelectedTokens();

    html.find("#set-initiative").click(async ev => {
      ev.preventDefault();
      let init = parseFloat(html.find("#initiative-value").val());
      if (isNaN(init)) return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.PleaseEnterValidNumber"));

      const combat = game.combat;
      if (!combat) return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.NoActiveCombat"));

      // Get selected tokens
      const selected = canvas.tokens.controlled;
      if (!selected.length) {
        return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.SelectAtLeastOneToken"));
      }

      // Apply initiative to each selected token’s combatant
      for (let token of selected) {
        const combatant = combat.getCombatantByToken(token.id);
        if (!combatant) {
          ui.notifications.warn(game.i18n.format("SFVTT.NotInCombat", { name: token.name }));
          continue;
        }

        await this.applyInitiative(combat, combatant, token, init);
      }
    });

    html.find("#reveal-initiative").click(async ev => {
      ev.preventDefault();
      if (!game.user.isGM) return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.OnlyGMReset"));
      if (!game.combat) return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.NoActiveCombat"));
      await game.sfvtt.initiative.reveal(game.combat);
      ui.notifications.info(game.i18n.localize("SFVTT.Info.InitiativeRevealed"));
    });

    // Set the speed of the blocking maneuver for every selected token
    html.find("#mark-blocking").click(async ev => {
      ev.preventDefault();
      const combat = game.combat;
      if (!combat) return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.NoActiveCombat"));

      const selected = canvas.tokens.controlled;
      if (!selected.length) {
        return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.SelectAtLeastOneToken"));
      }

      // Read once: the icon below is only for all to see if initiatives already are
      const visible = game.sfvtt.initiative.isVisible();
      const blockers = [];
      for (let token of selected) {
        const combatant = combat.getCombatantByToken(token.id);
        if (!combatant) {
          ui.notifications.warn(game.i18n.format("SFVTT.NotInCombat", { name: token.name }));
          continue;
        }
        if (token.actor.system.techniques.block.value <= 0) {
          ui.notifications.warn(`${token.name} has not learned block.`);
          continue;
        }

        // Block speed: dexterity + 4
        await this.applyInitiative(combat, combatant, token, token.actor.system.attributes.dexterity.value + 4);
        blockers.push(token);
      }

      if (visible && blockers.length) await this.setIcon("systems/sf_vtt/assets/icons/block.png", blockers);
    });

    // Mark selected tokens as having acted this round
    html.find("#mark-acted").click(async ev => {
      ev.preventDefault();
      this.setIcon("systems/sf_vtt/assets/icons/fist.png");
    });

    // --- Plus/minus buttons of the number inputs ---
    html.find(".step-btn").click(ev => {
      ev.preventDefault();
      const { stepTarget, step, max } = ev.currentTarget.dataset;
      const input = html.find(`#${stepTarget}`);
      input.val(DiceTools.stepValue(parseInt(input.val()), Number(step), Number(max)));
      this.updateRollLabel(html);
    });

    html.find("#num-dice, #target-value").on("input change", () => this.updateRollLabel(html));
    this.updateRollLabel(html);

    // --- Roll mode buttons (same stored mode as the chat buttons) ---
    html.find("[data-roll-mode]").click(async ev => {
      ev.preventDefault();
      const mode = ev.currentTarget.dataset.rollMode;
      console.log("DEBUG: dice roller sets roll mode", mode);
      await game.settings.set("core", "rollMode", mode);
      this.syncRollMode(html);
    });
    this.syncRollMode(html);
    this.observeChatRollMode(html);

    // --- Custom Dice Roller ---
    html.find("#roll-button").click(async ev => {
      ev.preventDefault();
      const { numDice, target } = DiceTools.rollValues(html);

      // Perform the roll
      const roll = await new Roll(`${numDice}d10cs>=${target}df=1`).evaluate();
      AudioHelper.play({src: CONFIG.sounds.dice, volume: 0.8, autoplay: true, loop: false}, true);

      // Sum up successes and deduct failures
      let successes = 0;
      roll.dice[0].results.forEach(die => {
        successes += die.count;
      });

//      const data = roll.toMessage({
//        speaker: ChatMessage.getSpeaker(),
//        flavor: `Rolled ${numDice}d10 vs Target ${target} → **${successes} successes**`
//      }, {create: false});
//      data.then(
//        function(value) {
//            value.style = 1;
//            ChatMessage.create(value);
//        },
//        function(error) {
//        }
//      );

      // Show in chat
      // roll.toMessage({
      //   speaker: ChatMessage.getSpeaker(),
      //   formula: "",
      //   //flavor: `Rolled ${numDice}d10 vs Target ${target} → **${successes} successes**`
      // });


      
      // Render dice HTML but remove formula
      let rollHTML = await roll.render();
      let elem = $(rollHTML);
      // elem.find(".dice-formula").remove();   // remove formula line
      // elem.find(".header").remove();   // remove formula
      elem.find(".dice-formula").remove();   // remove formula line
      elem.find(".part-formula").remove();   // remove formula line
      elem.find(".part-total").remove();   // remove total line
      elem.find(".dice-total").remove();   // remove total line

      // Build final message content
      // const content = `
      //   <div class="dice-roll">
      //    ${elem[0].outerHTML}
      //     <div class="dice-total">🤜 ${successes} successes</div>
      //   </div>
      // `;
      let msg = "";
      if (successes > 0) msg += "🤜 ";
      if (successes < 0) msg += "💔 ";
      msg += successes;
      msg += " " + game.i18n.localize(Math.abs(successes) === 1 ? "SFVTT.Roll.SuccessSingular" : "SFVTT.Roll.SuccessPlural");

      const content = `<div class="dice-roll">
        ${elem[0].outerHTML}
        <div class="dice-total">` + msg + `</div>
      `;

      // Send to chat with the roll mode that is currently selected (public, private, blind, self)
      const mode = game.settings.get("core", "rollMode");
      console.log("DEBUG: dice roller posts with roll mode", mode);
      ChatMessage.create(DiceTools.applyRollMode({
        user: game.user.id,
        speaker: ChatMessage.getSpeaker(),
        flavor: game.i18n.format("SFVTT.Roll.Flavor", { num: numDice, target: target }),
        content: content,
        // Foundry only hides blind rolls from the roller if the message counts as a roll
        rolls: [roll]
      }, mode));
    });

    // --- Reset All Initiatives (a.k.a. New round / GM only) ---
    html.find("#reset-initiatives").click(async ev => {
      ev.preventDefault();
      if (!game.user.isGM) return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.OnlyGMReset"));
      const combat = game.combat;
      if (!combat) return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.NoActiveCombat"));

      for (let combatant of combat.combatants) {
        await combat.setInitiative(combatant.id, null);
        await combatant.update({ img: "" });
      }
      await combat.nextRound();

      ui.notifications.info(game.i18n.localize("SFVTT.Utils.InitiativesReset"));
    });

    // End combat
    html.find("#end-combat").click(async ev => {
      ev.preventDefault();
      if (!game.user.isGM) return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.OnlyGMReset"));

      // Make sure there's an active combat
      const combat = game.combat;
      if (!combat) return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.NoActiveCombat"));

      // Ask for confirmation
      new Dialog({
        title: game.i18n.localize("SFVTT.Dialog.EndCombat.Title"),
        content: game.i18n.localize("SFVTT.Dialog.EndCombat.Content"),
        buttons: {
          yes: {
            icon: "<i class='fas fa-check'></i>",
            label: game.i18n.localize("SFVTT.Dialog.YesEndIt"),
            callback: async () => {
              await combat.endCombat(); // Foundry method to end current combat
              ui.notifications.info(game.i18n.localize("SFVTT.Info.CombatFinished"));
            }
          },
          no: {
            icon: "<i class='fas fa-times'></i>",
            label: game.i18n.localize("SFVTT.Dialog.Cancel")
          }
        },
        default: "no"
      }).render(true);
    });

    // --- Resource Manager Handlers ---
    const resourceHandler = (resource, change) => async (ev) => {
      ev.preventDefault();
      const token = canvas.tokens.controlled[0];
      if (!token || !token.actor) return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.SelectTokenModifyResources"));

      const actor = token.actor;
      const current = actor.system.resources[resource].current;
      const max = actor.system.resources[resource].max;
      const total = actor.system.resources[resource].total;
      let newValue = current + change;
      newValue = Math.max(0, Math.min(newValue, max)); // Clamp between 0 and max (temporary more than total is ok)

      await actor.update({ [`system.resources.${resource}.current`]: newValue });
      this.updateResourceDisplays(html);
      ui.notifications.info(`${token.name} ${resource}: ${newValue}/${total}`);
    };

    html.find("#health-increase").click(resourceHandler("health", 1));
    html.find("#health-decrease").click(resourceHandler("health", -1));
    html.find("#health-reset").click(async (ev) => {
      ev.preventDefault();
      const token = canvas.tokens.controlled[0];
      if (!token || !token.actor) return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.PleaseSelectToken"));
      const total = token.actor.system.resources.health.total;
      await token.actor.update({ "system.resources.health.current": total });
      this.updateResourceDisplays(html);
      ui.notifications.info(game.i18n.format("SFVTT.Info.HealthReset", { name: token.name, total: total }));
    });

    html.find("#chi-increase").click(resourceHandler("chi", 1));
    html.find("#chi-decrease").click(resourceHandler("chi", -1));
    html.find("#chi-reset").click(async (ev) => {
      ev.preventDefault();
      const token = canvas.tokens.controlled[0];
      if (!token || !token.actor) return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.PleaseSelectToken"));
      const total = token.actor.system.resources.chi.total;
      await token.actor.update({ "system.resources.chi.current": total });
      this.updateResourceDisplays(html);
      ui.notifications.info(game.i18n.format("SFVTT.Info.ChiReset", { name: token.name, total: total }));
    });

    html.find("#willpower-increase").click(resourceHandler("willpower", 1));
    html.find("#willpower-decrease").click(resourceHandler("willpower", -1));
    html.find("#willpower-reset").click(async (ev) => {
      ev.preventDefault();
      const token = canvas.tokens.controlled[0];
      if (!token || !token.actor) return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.PleaseSelectToken"));
      const total = token.actor.system.resources.willpower.total;
      await token.actor.update({ "system.resources.willpower.current": total });
      this.updateResourceDisplays(html);
      ui.notifications.info(game.i18n.format("SFVTT.Info.WillpowerReset", { name: token.name, total: total }));
    });
  }

  /** Next value for a plus/minus button: stays within 1..max, an empty field jumps to the nearer limit (1 or max). */
  static stepValue(current, direction, max) {
    if (Number.isNaN(current)) return direction < 0 ? 1 : max;
    return Math.min(max, Math.max(1, current + direction));
  }

  /** What the dice roller is going to roll; an empty field counts as 1. */
  static rollValues(html) {
    return {
      numDice: parseInt(html.find("#num-dice").val()) || 1,
      target: parseInt(html.find("#target-value").val()) || 1
    };
  }

  updateRollLabel(html) {
    const { numDice, target } = DiceTools.rollValues(html);
    html.find("#roll-button").text(game.i18n.format("SFVTT.Roll.Button", { num: numDice, target }));
  }

  /** Applies a roll mode to chat message data the way the chat roll mode buttons do. */
  static applyRollMode(data, mode) {
    const gms = () => ChatMessage.getWhisperRecipients("GM").map(u => u.id);
    data.whisper = [];
    data.blind = false;
    if (mode === "gmroll") data.whisper = gms();
    else if (mode === "blindroll") { data.whisper = gms(); data.blind = true; }
    else if (mode === "selfroll") data.whisper = [game.user.id];
    return data;
  }

  /** Marks the button of the stored roll mode as pressed. */
  syncRollMode(html) {
    const mode = game.settings.get("core", "rollMode");
    html.find("[data-roll-mode]").each((_, el) => {
      el.setAttribute("aria-pressed", String(el.dataset.rollMode === mode));
    });
  }

  /**
   * Foundry gives no event for roll mode changes, so watch the chat buttons (which are updated on every
   * change, whoever made it) and follow them. Re-attached when the chat is rendered again.
   */
  observeChatRollMode(html) {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
    const attach = () => {
      this._rollModeObserver?.disconnect();
      const chatButtons = document.getElementById("roll-privacy");
      if (!chatButtons) return;
      this._rollModeObserver = new MutationObserver(() => this.syncRollMode(html));
      this._rollModeObserver.observe(chatButtons, { attributes: true, attributeFilter: ["aria-pressed"], subtree: true });
    };
    if (this._onRenderChat) Hooks.off("renderChatLog", this._onRenderChat);
    this._onRenderChat = () => { attach(); this.syncRollMode(html); };
    Hooks.on("renderChatLog", this._onRenderChat);
    attach();
  }

  /** Adds the tie breakers to the speed and sets it, hidden or visible depending on the current state. */
  async applyInitiative(combat, combatant, token, speed) {
    const attributes = token.actor.system.attributes;
    // Wits added as tenth, perception as hundredth, random d10 (0-9) as thousandth
    const value = speed + attributes.wits.value / 10 + attributes.perception.value / 100
      + Math.floor(Math.random() * 10) / 1000;
    if (game.sfvtt.initiative.isVisible()) {
      await combat.setInitiative(combatant.id, value);
    } else {
      game.sfvtt.initiative.submit(combat, combatant, value);
    }
    ui.notifications.info(game.i18n.format("SFVTT.Info.InitiativeSet", { name: token.name, value }));
  }

  updateResourceDisplays(html) {
    const token = canvas.tokens.controlled[0];
    if (!token || !token.actor) {
      html.find(".resource-value").text("—/—");
      html.find("#mark-blocking").prop("disabled", true);
      return;
    }

    const health = token.actor.system.resources.health;
    const chi = token.actor.system.resources.chi;
    const willpower = token.actor.system.resources.willpower;

    html.find("#health-display").text(`${health.current}/${health.total}`);
    html.find("#chi-display").text(`${chi.current}/${chi.total}`);
    html.find("#willpower-display").text(`${willpower.current}/${willpower.total}`);

    // Disable mark-blocking button if no selected combatant has learned block
    const isBlockDisabled = canvas.tokens.controlled.every(t => !(t.actor?.system.techniques.block.value > 0));
    html.find("#mark-blocking").prop("disabled", isBlockDisabled);
  }

  /**
   * Keeps the resource manager current. Values are also edited on the character sheet and the token bars:
   * linked tokens report that as an actor update, unlinked ones through their token or actor delta.
   */
  followSelectedTokens() {
    this.unfollowSelectedTokens();
    const refresh = () => { if (this._html) this.updateResourceDisplays(this._html); };
    const refreshIf = matches => (...args) => { if (canvas.tokens.controlled.some(t => matches(t, ...args))) refresh(); };
    this._resourceHooks = {
      controlToken: refresh,
      updateActor: refreshIf((token, actor) => token.actor?.id === actor.id),
      updateToken: refreshIf((token, document) => token.id === document.id),
      updateActorDelta: refreshIf((token, delta) => token.id === delta.parent?.id)
    };
    for (const [name, fn] of Object.entries(this._resourceHooks)) Hooks.on(name, fn);
  }

  unfollowSelectedTokens() {
    for (const [name, fn] of Object.entries(this._resourceHooks ?? {})) Hooks.off(name, fn);
  }

  close(options) {
    // Clean up hooks when app closes
    this.unfollowSelectedTokens();
    if (this._onRenderChat) Hooks.off("renderChatLog", this._onRenderChat);
    this._rollModeObserver?.disconnect();
    return super.close(options);
  }

  async setIcon(actedIcon, tokens) {
    const combat = game.combat;
    if (!combat) return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.NoActiveCombat"));

    const selected = tokens ?? canvas.tokens.controlled;
    if (!selected.length) {
      return ui.notifications.warn(game.i18n.localize("SFVTT.Utils.SelectAtLeastOneToken"));
    }

    for (let token of selected) {
      if (!game.user.isGM && !token.isOwner) {
        ui.notifications.warn(game.i18n.format("SFVTT.Utils.NoPermissionMark", { name: token.name }));
        continue;
      }

      const combatant = combat.getCombatantByToken(token.id);
      if (!combatant) {
        ui.notifications.warn(game.i18n.format("SFVTT.NotInCombat", { name: token.name }));
        continue;
      }

      let mark = true;
      if (combatant.img === actedIcon) {
        mark = false;
      } else {
        ui.notifications.info(game.i18n.format("SFVTT.MarkedAsActed", { name: token.name }));
      }

      const activeGm = game.users.activeGM;
      const queryData = {
        tokenId: token.id,
        mark: mark,
        icon: mark ? actedIcon : ""
      };
      const queryValue = await activeGm.query("sf_vtt.markActed", queryData, { timeout: 5 * 1000 });
    }
  }
}