/**
 * FU HP/MP Adjuster
 * Adds a scene control tool + macro-friendly API to quickly add/subtract
 * HP or MP by a chosen amount on selected tokens (or the assigned character)
 * in the Fabula Ultima (projectfu) game system.
 */

const MODULE_ID = "fu-hp-mp-adjuster";

class FUHPMPAdjuster {
  /** Resource keys this module knows how to adjust, and the candidate data paths for each. */
  static RESOURCE_PATHS = {
    hp: ["system.resources.hp", "system.hp"],
    mp: ["system.resources.mp", "system.mp"]
  };

  /**
   * Open the Add/Subtract dialog.
   */
  static openDialog() {
    const content = FUHPMPAdjuster.buildFormHtml();

    new Dialog(
      {
        title: game.i18n.localize("FUHPMP.DialogTitle"),
        content,
        buttons: {
          subtract: {
            icon: '<i class="fas fa-minus"></i>',
            label: game.i18n.localize("FUHPMP.Subtract"),
            callback: (html) => FUHPMPAdjuster.handleSubmit(html, "subtract")
          },
          add: {
            icon: '<i class="fas fa-plus"></i>',
            label: game.i18n.localize("FUHPMP.Add"),
            callback: (html) => FUHPMPAdjuster.handleSubmit(html, "add")
          }
        },
        default: "add"
      },
      { width: 320, classes: ["fu-hp-mp-adjuster-dialog"] }
    ).render(true);
  }

  static buildFormHtml() {
    return `
      <form class="fu-hp-mp-adjuster-form">
        <div class="form-group">
          <label>${game.i18n.localize("FUHPMP.Resource")}</label>
          <select name="resource">
            <option value="hp">${game.i18n.localize("FUHPMP.HP")}</option>
            <option value="mp">${game.i18n.localize("FUHPMP.MP")}</option>
          </select>
        </div>
        <div class="form-group">
          <label>${game.i18n.localize("FUHPMP.Amount")}</label>
          <input type="number" name="amount" value="1" min="0" step="1" autofocus />
        </div>
        <p class="notes">${game.i18n.localize("FUHPMP.Notes")}</p>
      </form>`;
  }

  static handleSubmit(html, operation) {
    const root = html[0] ?? html;
    const amountField = root.querySelector('[name="amount"]');
    const resourceField = root.querySelector('[name="resource"]');

    const amount = Number(amountField?.value);
    const resource = resourceField?.value;

    if (!Number.isFinite(amount) || amount < 0) {
      ui.notifications.warn(game.i18n.localize("FUHPMP.InvalidAmount"));
      return;
    }

    FUHPMPAdjuster.adjust(resource, amount, operation);
  }

  /**
   * Determine which actors should be affected: controlled tokens' actors,
   * falling back to the user's assigned character if nothing is selected.
   */
  static getTargetActors() {
    const controlled = canvas?.tokens?.controlled ?? [];
    let actors = controlled.map((t) => t.actor).filter((a) => !!a);

    if (actors.length === 0 && game.user.character) {
      actors = [game.user.character];
    }

    // De-duplicate in case multiple tokens share the same actor (unlinked or linked).
    return [...new Map(actors.map((a) => [a.uuid ?? a.id, a])).values()];
  }

  /**
   * Find the first valid resource path (containing a numeric "value") on the actor.
   */
  static resolveResourcePath(actor, resource) {
    const candidates = FUHPMPAdjuster.RESOURCE_PATHS[resource] ?? [];
    for (const base of candidates) {
      const value = foundry.utils.getProperty(actor, `${base}.value`);
      if (typeof value === "number") return base;
    }
    return null;
  }

  /**
   * Core API: adjust a resource ("hp" | "mp") on all target actors by amount,
   * using operation "add" or "subtract". Values are clamped to [min, max].
   */
  static async adjust(resource, amount, operation) {
    resource = String(resource).toLowerCase();
    operation = String(operation).toLowerCase();

    if (!["hp", "mp"].includes(resource)) {
      ui.notifications.error(`FU HP/MP Adjuster: unknown resource "${resource}"`);
      return;
    }
    if (!["add", "subtract"].includes(operation)) {
      ui.notifications.error(`FU HP/MP Adjuster: unknown operation "${operation}"`);
      return;
    }
    if (!Number.isFinite(amount) || amount < 0) {
      ui.notifications.warn(game.i18n.localize("FUHPMP.InvalidAmount"));
      return;
    }

    const actors = FUHPMPAdjuster.getTargetActors();
    if (actors.length === 0) {
      ui.notifications.warn(game.i18n.localize("FUHPMP.NoTargets"));
      return;
    }

    const results = [];

    for (const actor of actors) {
      if (!actor.isOwner) {
        ui.notifications.warn(`${game.i18n.localize("FUHPMP.NoPermission")}: ${actor.name}`);
        continue;
      }

      const path = FUHPMPAdjuster.resolveResourcePath(actor, resource);
      if (!path) {
        ui.notifications.warn(`${game.i18n.localize("FUHPMP.NoResourceData")}: ${actor.name}`);
        continue;
      }

      const current = foundry.utils.getProperty(actor, `${path}.value`) ?? 0;
      const max = foundry.utils.getProperty(actor, `${path}.max`) ?? current;
      const min = foundry.utils.getProperty(actor, `${path}.min`) ?? 0;

      let newValue = operation === "add" ? current + amount : current - amount;
      newValue = Math.min(Math.max(newValue, min), max);

      if (newValue !== current) {
        await actor.update({ [`${path}.value`]: newValue });
      }

      results.push({
        name: actor.name,
        resource: resource.toUpperCase(),
        from: current,
        to: newValue,
        delta: newValue - current
      });
    }

    if (results.length > 0) {
      FUHPMPAdjuster.postChatMessage(results, operation);
    }
  }

  static postChatMessage(results, operation) {
    const verb =
      operation === "add" ? game.i18n.localize("FUHPMP.Gained") : game.i18n.localize("FUHPMP.Lost");

    const rows = results
      .map((r) => {
        const cls = r.delta >= 0 ? "fu-gain" : "fu-loss";
        const sign = r.delta >= 0 ? "+" : "";
        return `<li><strong>${r.name}</strong> ${verb} <span class="${cls}">${sign}${r.delta} ${r.resource}</span> &rarr; ${r.to}</li>`;
      })
      .join("");

    const content = `
      <div class="fu-hp-mp-adjuster-chat">
        <div class="fu-hp-mp-header">${game.i18n.localize("FUHPMP.ChatTitle")}</div>
        <ul>${rows}</ul>
      </div>`;

    ChatMessage.create({
      content,
      speaker: ChatMessage.getSpeaker()
    });
  }
}

Hooks.once("init", () => {
  console.log(`${MODULE_ID} | Initializing`);
});

Hooks.once("ready", () => {
  const mod = game.modules.get(MODULE_ID);
  if (mod) {
    // Exposed for use in macros, e.g.:
    //   game.modules.get("fu-hp-mp-adjuster").api.adjust("hp", 5, "subtract");
    mod.api = {
      adjust: FUHPMPAdjuster.adjust,
      openDialog: FUHPMPAdjuster.openDialog
    };
  }

  if (game.system.id !== "projectfu") {
    console.warn(
      `${MODULE_ID} | This module is designed for the "projectfu" (Fabula Ultima) system. ` +
        `Current system: "${game.system.id}". Resource paths may not match.`
    );
  }
});

/**
 * Add a tool button to the Token controls group.
 * Supports both the legacy (array) and modern (object) getSceneControlButtons formats.
 */
Hooks.on("getSceneControlButtons", (controls) => {
  const tool = {
    name: MODULE_ID,
    title: "FUHPMP.ToolTitle",
    icon: "fas fa-heart-pulse",
    button: true,
    onClick: () => FUHPMPAdjuster.openDialog(),
    onChange: () => FUHPMPAdjuster.openDialog()
  };

  if (Array.isArray(controls)) {
    // Foundry v11-v12 style: controls is an array of control groups.
    const tokenControls = controls.find((c) => c.name === "token" || c.name === "tokens");
    if (tokenControls) tokenControls.tools.push(tool);
  } else if (controls && typeof controls === "object") {
    // Foundry v13+ style: controls is a keyed object, tools is a keyed object.
    const tokenControls = controls.tokens ?? controls.token;
    if (tokenControls) {
      tokenControls.tools[tool.name] = tool;
    }
  }
});
