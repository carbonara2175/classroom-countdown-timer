const assert = require("node:assert/strict");
const test = require("node:test");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function loadTimer({ audioAvailable = true } = {}) {
  let now = 1_000_000;
  let intervalCallback;
  const elements = Object.fromEntries(
    ["minutes", "seconds", "display-area", "display", "message", "start", "pause", "reset", "sound-enabled", "test-sound", "preset-1", "preset-3", "preset-5"].map((id) => [
      id,
      {
        value: id === "minutes" ? "3" : id === "seconds" ? "0" : "",
        textContent: "",
        disabled: false,
        checked: id === "sound-enabled",
        classes: new Set(),
        classList: {
          toggle(className, force) {
            if (force) elements[id].classes.add(className);
            else elements[id].classes.delete(className);
          },
          contains(className) {
            return elements[id].classes.has(className);
          },
        },
        listeners: {},
        addEventListener(event, listener) {
          this.listeners[event] = listener;
        },
      },
    ]),
  );

  const audio = { oscillatorStarts: 0, contextCreations: 0 };
  class AudioContextMock {
    constructor() {
      audio.contextCreations += 1;
      this.currentTime = 0;
      this.state = "running";
      this.destination = {};
    }

    resume() {
      this.state = "running";
      return Promise.resolve();
    }

    createOscillator() {
      return {
        type: "",
        frequency: { setValueAtTime() {} },
        connect() {},
        start() { audio.oscillatorStarts += 1; },
        stop() {},
      };
    }

    createGain() {
      return {
        gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
      };
    }
  }

  const context = {
    document: { querySelector: (selector) => elements[selector.slice(1)] },
    window: audioAvailable ? { AudioContext: AudioContextMock } : {},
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
    audio,
    advanceOneSecond() {
      now += 1_000;
      intervalCallback();
    },
  };
}

function flushAudioPromises() {
  return new Promise((resolve) => setImmediate(resolve));
}

function assertWarning(elements, expected) {
  assert.equal(elements["display-area"].classList.contains("display-area-warning"), expected);
  assert.equal(elements.message.textContent, expected ? "残り1分です" : "");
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

test("1:01は通常表示で、1:00から0:01までは注意表示になる", () => {
  const { elements, advanceOneSecond } = loadTimer();
  elements.minutes.value = "1";
  elements.seconds.value = "1";
  elements.seconds.listeners.change();
  assertWarning(elements, false);

  elements.start.listeners.click();
  advanceOneSecond();
  assert.equal(elements.display.textContent, "1:00");
  assertWarning(elements, true);

  for (let second = 59; second >= 1; second -= 1) advanceOneSecond();
  assert.equal(elements.display.textContent, "0:01");
  assertWarning(elements, true);
});

test("0:00では注意表示を終了し、終了メッセージだけを表示する", () => {
  const { elements, advanceOneSecond } = loadTimer();
  elements.minutes.value = "0";
  elements.seconds.value = "1";
  elements.seconds.listeners.change();
  elements.start.listeners.click();
  advanceOneSecond();

  assert.equal(elements.display.textContent, "0:00");
  assert.equal(elements["display-area"].classList.contains("display-area-warning"), false);
  assert.equal(elements.message.textContent, "時間です！");
});

test("0:30は設定時と開始時に注意表示になり、一時停止・再開でも維持する", () => {
  const { elements, advanceOneSecond } = loadTimer();
  elements.minutes.value = "0";
  elements.seconds.value = "30";
  elements.seconds.listeners.change();
  assertWarning(elements, true);

  elements.start.listeners.click();
  elements.pause.listeners.click();
  assertWarning(elements, true);
  elements.start.listeners.click();
  advanceOneSecond();
  assertWarning(elements, true);
});

test("3分へのリセットとプリセットで通常表示へ戻り、1分プリセットでは注意表示になる", () => {
  const { elements } = loadTimer();
  elements["preset-1"].listeners.click();
  assertWarning(elements, true);

  elements["preset-3"].listeners.click();
  assertWarning(elements, false);

  elements.minutes.value = "0";
  elements.seconds.value = "30";
  elements.seconds.listeners.change();
  assertWarning(elements, true);
  elements.minutes.value = "3";
  elements.seconds.value = "0";
  elements.reset.listeners.click();
  assertWarning(elements, false);
});

test("音を確認すると2音のチャイムを1回再生する", async () => {
  const { elements, audio } = loadTimer();
  elements["test-sound"].listeners.click();
  await flushAudioPromises();

  assert.equal(audio.contextCreations, 1);
  assert.equal(audio.oscillatorStarts, 2);
});

test("終了音は0:00で1回だけ鳴り、一時停止と再開でも重複しない", async () => {
  const { elements, audio, advanceOneSecond } = loadTimer();
  elements.minutes.value = "0";
  elements.seconds.value = "2";
  elements.seconds.listeners.change();
  elements.start.listeners.click();
  advanceOneSecond();
  elements.pause.listeners.click();
  elements.start.listeners.click();
  advanceOneSecond();
  await flushAudioPromises();

  assert.equal(elements.display.textContent, "0:00");
  assert.equal(audio.oscillatorStarts, 2);
});

test("終了音をオフにすると0:00でも鳴らない", async () => {
  const { elements, audio, advanceOneSecond } = loadTimer();
  elements["sound-enabled"].checked = false;
  elements.minutes.value = "0";
  elements.seconds.value = "1";
  elements.seconds.listeners.change();
  elements.start.listeners.click();
  advanceOneSecond();
  await flushAudioPromises();

  assert.equal(audio.oscillatorStarts, 0);
  assert.equal(elements.message.textContent, "時間です！");
});

test("リセット後の次の終了ではチャイムを再び鳴らす", async () => {
  const { elements, audio, advanceOneSecond } = loadTimer();
  elements.minutes.value = "0";
  elements.seconds.value = "1";
  elements.seconds.listeners.change();
  elements.start.listeners.click();
  advanceOneSecond();
  await flushAudioPromises();
  elements.reset.listeners.click();
  elements.start.listeners.click();
  advanceOneSecond();
  await flushAudioPromises();

  assert.equal(audio.oscillatorStarts, 4);
});

test("Web Audio APIがなくても終了表示は正常に動く", async () => {
  const { elements, advanceOneSecond } = loadTimer({ audioAvailable: false });
  elements.minutes.value = "0";
  elements.seconds.value = "1";
  elements.seconds.listeners.change();
  elements.start.listeners.click();
  advanceOneSecond();
  await flushAudioPromises();

  assert.equal(elements.display.textContent, "0:00");
  assert.equal(elements.message.textContent, "時間です！");
});
