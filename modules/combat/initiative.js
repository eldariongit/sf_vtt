// Hidden / revealed initiative handling for the combat tracker.
// State and the "set but hidden" map live locally on every client and are kept in sync via socket.
// The GM is the bearer of the true state.

const SOCKET_EVENT = "system.sf_vtt";
const STORAGE_KEY = "sf_vtt.initiativeState";

const dbg = (...args) => console.log("DEBUG:", ...args);

class InitiativeState {
  constructor() {
    this.combatId = null;
    this.state = "hidden"; // "hidden" | "visible" | undefined (unknown, waiting for GM)
    this.map = new Map(); // combatantId -> initiative value
  }

  // ---- state helpers ----

  /** Make sure our local state belongs to the given combat; otherwise start fresh. */
  _sync(combat) {
    if (!combat) return;
    if (this.combatId !== combat.id) {
      dbg("combat changed, fresh state", { from: this.combatId, to: combat.id });
      this.combatId = combat.id;
      this.state = "hidden";
      this.map.clear();
    }
  }

  _persist() {
    if (!game.user.isGM) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
        combatId: this.combatId,
        state: this.state,
        entries: [...this.map.entries()]
      }));
    } catch (err) {
      dbg("persist failed", err);
    }
  }

  _restore(combat) {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (saved.combatId !== combat.id) return false;
      this.combatId = saved.combatId;
      this.state = saved.state;
      this.map = new Map(saved.entries);
      dbg("GM state restored from sessionStorage", { state: this.state, entries: saved.entries });
      return true;
    } catch (err) {
      dbg("restore failed", err);
      return false;
    }
  }

  _render() {
    dbg("re-render combat tracker", { state: this.state, map: [...this.map.entries()] });
    ui.combat?.render();
  }

  _emit(payload) {
    dbg("socket emit", payload);
    game.socket.emit(SOCKET_EVENT, payload);
  }

  // ---- local mutations ----

  resetForNewRound(combat) {
    this.combatId = combat.id;
    this.state = "hidden";
    this.map.clear();
    dbg("new round: state=hidden, map cleared", { combatId: combat.id, round: combat.round });
    this._persist();
    this._render();
  }

  _store(combatantId, value) {
    this.map.set(combatantId, value);
    dbg("stored initiative in local map", { combatantId, value, size: this.map.size });
    this._persist();
  }

  _setVisible() {
    this.state = "visible";
    this.map.clear();
    dbg("state=visible, map cleared");
    this._persist();
    this._render();
  }

  // ---- public API ----

  isVisible() {
    return this.state === "visible";
  }

  /**
   * Set an initiative value for a combatant while the state is not "visible".
   * The value is stored locally (emit does not echo to the sender) and broadcast to everyone else.
   */
  submit(combat, combatant, value) {
    this._sync(combat);
    this._store(combatant.id, value);
    this._emit({ type: "initSet", combatId: combat.id, combatantId: combatant.id, value });
    this._render();
  }

  /** GM only: write all stored values to the combat, then tell everyone the state is visible. */
  async reveal(combat) {
    if (!game.user.isGM || !combat) return;
    this._sync(combat);
    dbg("GM reveals initiatives", [...this.map.entries()]);
    for (const [combatantId, value] of this.map) {
      if (!combat.combatants.get(combatantId)) {
        dbg("reveal: combatant not found, skipped", combatantId);
        continue;
      }
      await combat.setInitiative(combatantId, value);
    }
    this._emit({ type: "reveal", combatId: combat.id });
    this._setVisible();
  }

  /** Called from the renderCombatTracker hook. */
  decorateTracker(html) {
    const combat = game.combat;
    if (!combat) return;
    this._sync(combat);
    if (this.state === "visible") return;

    const root = html instanceof HTMLElement ? html : html?.[0];
    if (!root) return;
    const rows = root.querySelectorAll(".combatant[data-combatant-id]");
    dbg("decorating tracker", { state: this.state, rows: rows.length });

    rows.forEach(row => {
      const id = row.dataset.combatantId;
      const cell = row.querySelector(".token-initiative");
      if (!cell) {
        dbg("no .token-initiative cell in row, markup mismatch?", row.outerHTML);
        return;
      }
      const isSet = this.map.has(id);
      const marker = document.createElement("span");
      marker.className = `sfvtt-init-marker ${isSet ? "sfvtt-init-set" : "sfvtt-init-unset"}`;
      marker.textContent = isSet ? "!" : "?";
      cell.replaceChildren(marker);
    });
  }

  // ---- socket ----

  onSocket(data) {
    if (!data || typeof data.type !== "string") return;
    const combat = game.combat;
    if (!combat || combat.id !== data.combatId) {
      dbg("socket message ignored (other/no combat)", data);
      return;
    }
    dbg("socket received", data);

    switch (data.type) {
      case "initSet":
        this._sync(combat);
        if (this.state === "visible") return; // already revealed, document holds the truth
        this._store(data.combatantId, data.value);
        this._render();
        break;
      case "reveal":
        this._sync(combat);
        this._setVisible();
        break;
      case "requestState":
        if (!game.user.isGM) return;
        this._sync(combat);
        this._emit({
          type: "stateReply",
          combatId: combat.id,
          state: this.state,
          entries: [...this.map.entries()]
        });
        break;
      case "stateReply":
        if (game.user.isGM || this.state !== undefined) return;
        this.combatId = combat.id;
        this.state = data.state;
        this.map = new Map(data.entries);
        dbg("state received from GM", { state: this.state, entries: data.entries });
        this._render();
        break;
    }
  }

  onReady() {
    game.socket.on(SOCKET_EVENT, data => this.onSocket(data));
    const combat = game.combat;
    dbg("ready", { isGM: game.user.isGM, combat: combat?.id, started: combat?.started });
    if (!combat) return;

    if (game.user.isGM) {
      if (!this._restore(combat)) this._sync(combat);
    } else {
      // Late join: true state is held by the GM, ask for it.
      this.combatId = combat.id;
      this.state = undefined;
      this.map.clear();
      this._emit({ type: "requestState", combatId: combat.id });
    }
  }
}

export const sfvttInit = new InitiativeState();

export function registerInitiativeHooks() {
  Hooks.once("ready", () => sfvttInit.onReady());

  Hooks.on("renderCombatTracker", (app, html) => sfvttInit.decorateTracker(html));

  // A new round (including combat start, round 0 -> 1) hides all initiatives again.
  Hooks.on("updateCombat", async (combat, changed) => {
    if (!changed || typeof changed.round === "undefined") return;
    sfvttInit.resetForNewRound(combat);
    if (!game.user.isGM) return;
    const updates = combat.combatants
      .filter(c => c.initiative !== null)
      .map(c => ({ _id: c.id, initiative: null }));
    dbg("GM clears document initiatives", updates.length);
    if (updates.length) await combat.updateEmbeddedDocuments("Combatant", updates);
  });

  Hooks.on("createCombat", combat => sfvttInit.resetForNewRound(combat));
  Hooks.on("deleteCombat", combat => {
    dbg("combat deleted", combat.id);
    if (sfvttInit.combatId === combat.id) {
      sfvttInit.combatId = null;
      sfvttInit.map.clear();
      sfvttInit.state = "hidden";
    }
  });
}
