const scenes = {
  auto: "Auto",
  dawn: "Dawn",
  day: "Day",
  dusk: "Dusk",
  night: "Night",
};
const chromeColors = {
  dawn: "#fff5ec",
  day: "#f2f7f7",
  dusk: "#251f34",
  night: "#071524",
};
export function phase(hour) {
  if (hour < 6 || hour >= 19) return "night";
  if (hour < 8) return "dawn";
  return hour < 17 ? "day" : "dusk";
}
export function greeting(hour) {
  return hour < 5
    ? "Hello"
    : hour < 12
      ? "Good morning"
      : hour < 17
        ? "Good afternoon"
        : "Good evening";
}
export function appearanceControls(mode) {
  return `<fieldset class="appearance"><legend>Appearance</legend><small>Auto follows this device’s local time.</small><div>${Object.entries(
    scenes,
  )
    .map(
      ([id, label]) =>
        `<label><input type="radio" name="appearance" value="${id}" ${mode === id ? "checked" : ""}><span aria-hidden="true"></span>${label}</label>`,
    )
    .join("")}</div></fieldset>`;
}
export function installAppearance() {
  let mode = "auto";
  const refresh = () => {
    const hour = new Date().getHours(),
      scene = mode === "auto" ? phase(hour) : mode;
    const root = document.documentElement;
    if (root.dataset.scene !== scene) {
      root.dataset.scene = scene;
      document.querySelector('meta[name="theme-color"]').content =
        chromeColors[scene];
    }
    const label = document.querySelector(".hello small");
    if (label) label.textContent = greeting(hour) + ",";
  };
  const set = (value) => {
    mode = Object.hasOwn(scenes, value) ? value : "auto";
    refresh();
  };
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", refresh);
  window.addEventListener("focus", refresh);
  setInterval(refresh, 30000);
  refresh();
  return set;
}
