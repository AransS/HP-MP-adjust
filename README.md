# FU HP/MP Adjuster

A small Foundry VTT module for the **Fabula Ultima (`projectfu`)** game system.
It adds a button to the Token controls toolbar that lets you add or subtract
HP or MP, by any amount you choose, from the currently selected token(s) —
or from your assigned character if nothing is selected.

## Features

- Toolbar button (heart-pulse icon) in the **Token Controls** group.
- Dialog to pick **HP or MP**, an **amount**, and **Add** or **Subtract**.
- Works on **multiple selected tokens** at once.
- Falls back to your **assigned character** if no token is selected.
- Values are automatically **clamped** between 0 and the resource's max.
- Posts a short **chat message** summarizing what changed.
- Exposes a small **API** so you can wire it into your own macros/hotbar.

## Installation

### Option A — Manifest URL (recommended once hosted on GitHub Releases)

1. In Foundry, go to **Add-on Modules → Install Module**.
2. Paste the manifest URL:
   `https://github.com/YOUR-USERNAME/fu-hp-mp-adjuster/releases/latest/download/module.json`
3. Click **Install**.

### Option B — Manual install

1. Unzip this package.
2. Copy the `fu-hp-mp-adjuster` folder into your Foundry `Data/modules/` directory.
3. Restart Foundry (or refresh the Setup screen).
4. Enable **FU HP/MP Adjuster** in your world's **Manage Modules** settings.

## Usage

1. Select one or more tokens on the canvas (or select none to target your
   assigned character).
2. Click the heart-pulse icon in the left-hand **Token Controls** toolbar.
3. Choose **HP** or **MP**, type an amount, and click **Add** or **Subtract**.
4. A chat message reports the result for each affected actor.

## Macro / API usage

The module exposes an API you can call from a macro:

```js
// Subtract 5 HP from currently selected tokens (or assigned character)
game.modules.get("fu-hp-mp-adjuster").api.adjust("hp", 5, "subtract");

// Add 10 MP
game.modules.get("fu-hp-mp-adjuster").api.adjust("mp", 10, "add");

// Open the dialog directly
game.modules.get("fu-hp-mp-adjuster").api.openDialog();
```

## Notes on compatibility

This module reads/writes the standard `projectfu` actor data paths:

- `system.resources.hp.value` / `.max`
- `system.resources.mp.value` / `.max`

If a future version of the Fabula Ultima system changes these paths, update
the `RESOURCE_PATHS` map at the top of `scripts/main.js` accordingly.

The module also supports both the legacy (array-based) and current
(object-based) `getSceneControlButtons` hook signatures, so it should work
across recent Foundry versions (v11–v13+).

## License

MIT
