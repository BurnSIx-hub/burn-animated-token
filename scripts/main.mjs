import { Stage } from "./stage.mjs";
import { addButton } from "./button.mjs";

const ID = "burn-animated-token", SOCKET = `module.${ID}`;
const stage = new Stage();

const apply = () => {
  stage.light = game.settings.get(ID, "light");
  if (!canvas.app) return;
  if (game.settings.get(ID, "enabled")) stage.start();
  else stage.stop();
};

/** A token has been edited: everyone reads its files again. */
const refresh = (src) => {
  stage.refresh(src);
  game.socket.emit(SOCKET, { refresh: src });
};

Hooks.once("init", () => {
  game.settings.register(ID, "enabled", {
    name: "BLT.Settings.enabled.name", hint: "BLT.Settings.enabled.hint",
    scope: "client", config: true, type: new foundry.data.fields.BooleanField({ initial: true }), onChange: apply
  });
  game.settings.register(ID, "light", {
    name: "BLT.Settings.light.name", hint: "BLT.Settings.light.hint",
    scope: "client", config: true, type: new foundry.data.fields.BooleanField({ initial: false }), onChange: apply
  });
  game.modules.get(ID).api = { stats: () => stage.stats() };
});
Hooks.once("ready", () => game.socket.on(SOCKET, (message) => { if (typeof message?.refresh === "string") stage.refresh(message.refresh); }));
Hooks.on("canvasReady", apply);
for (const sheet of ["TokenConfig", "PrototypeTokenConfig"]) Hooks.on(`render${sheet}`, (app, form) => addButton(app, form, refresh));
