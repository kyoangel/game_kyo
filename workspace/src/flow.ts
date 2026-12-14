import { getScreen } from "./mode";
import { storage } from "./storage";

const pauseDialog = () => document.querySelector<HTMLDialogElement>("#pause-menu");

export function isPaused(): boolean {
  return pauseDialog()?.open === true;
}

export function installFlow(restart: () => void, tutorial: boolean): void {
  const dialog = pauseDialog()!;
  const guide = document.querySelector<HTMLDetailsElement>("#control-guide")!;
  const toggle = () => {
    if (dialog.open) dialog.close();
    else if (getScreen() !== "menu") dialog.showModal();
  };

  document.querySelectorAll("[data-pause]").forEach(button => button.addEventListener("click", toggle));
  dialog.querySelector("[data-restart]")!.addEventListener("click", () => {
    dialog.close();
    restart();
  });
  window.addEventListener("keydown", event => {
    if (event.code === "KeyP" && !event.repeat) toggle();
  });

  guide.querySelector("p")!.textContent = matchMedia("(pointer: coarse)").matches
    ? "在棋盤上滑動，讓相鄰數字湊成 10。冒險中可點選法術與目標。"
    : "用方向鍵或 WASD 滑動棋盤，讓相鄰數字湊成 10。冒險中可點選法術與目標。";
  if (tutorial && storage.getItem("mathMerge10ControlsSeen") !== "1") {
    guide.open = true;
    storage.setItem("mathMerge10ControlsSeen", "1");
  }
}
