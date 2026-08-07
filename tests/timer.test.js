const assert = require("node:assert/strict");
const test = require("node:test");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadTimer() {
  let now = 1_000_000;
  let intervalCallback;
  const elements = Object.fromEntries(
    ["minutes", "seconds", "display", "message", "start", "pause", "reset", "preset-1", "preset-3", "preset-5"].map((id) => [
      id,
      {
        value: id === "minutes" ? "3" : id === "seconds" ? "0" : "",
        textContent: "",
        disabled: false,
        listeners: {},
        addEventListener(event, listener) {
          this.listeners[event] = listener;
        },
      },
    ]),
  );

  const context = {
    document: { querySelector: (selector) => elements[selector.slice(1)] },
    Date: { now: () => now },
    setInterval: (callback) => {
      intervalCallback = callback;
      return 1;
    },
    clearInterval: () => {},
  };
  const script = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
  vm.runInNewContext(script, context);

  return {
    elements,
    advanceOneSecond() {
      now += 1_000;
      intervalCallback();
    },
  };
}

for (const minutes of [1, 3, 5]) {
  test(`${minutes}分プリセットは時間を設定するが開始しない`, () => {
    const { elements } = loadTimer();
    elements[`preset-${minutes}`].listeners.click();

    assert.equal(elements.minutes.value, minutes);
    assert.equal(elements.seconds.value, 0);
    assert.equal(elements.display.textContent, `${minutes}:00`);
    assert.equal(elements.start.disabled, false);
    assert.equal(elements.pause.disabled, true);
  });
}

test("動作中はプリセットが無効になる", () => {
  const { elements } = loadTimer();
  elements.start.listeners.click();
  for (const minutes of [1, 3, 5]) {
    assert.equal(elements[`preset-${minutes}`].disabled, true);
  }
});

test("一時停止中のプリセット選択は新しい時間で停止状態にする", () => {
  const { elements, advanceOneSecond } = loadTimer();
  elements.start.listeners.click();
  advanceOneSecond();
  elements.pause.listeners.click();
  elements["preset-5"].listeners.click();

  assert.equal(elements.display.textContent, "5:00");
  assert.equal(elements.start.disabled, false);
  assert.equal(elements.pause.disabled, true);
  assert.equal(elements["preset-1"].disabled, false);
});

for (const [minutes, seconds, expected, afterOneSecond] of [
  [0, 30, "0:30", "0:29"],
  [1, 20, "1:20", "1:19"],
  [3, 0, "3:00", "2:59"],
]) {
  test(`${minutes}分${seconds}秒を設定して開始できる`, () => {
    const { elements, advanceOneSecond } = loadTimer();
    elements.minutes.value = String(minutes);
    elements.seconds.value = String(seconds);
    elements.seconds.listeners.change();

    assert.equal(elements.display.textContent, expected);
    elements.start.listeners.click();
    assert.equal(elements.minutes.disabled, true);
    assert.equal(elements.seconds.disabled, true);
    assert.equal(elements.display.textContent, expected);
    advanceOneSecond();
    assert.equal(elements.display.textContent, afterOneSecond);
  });
}
