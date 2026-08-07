const minutesInput = document.querySelector("#minutes");
const secondsInput = document.querySelector("#seconds");
const display = document.querySelector("#display");
const displayArea = document.querySelector("#display-area");
const message = document.querySelector("#message");
const startButton = document.querySelector("#start");
const pauseButton = document.querySelector("#pause");
const resetButton = document.querySelector("#reset");
const presetButtons = [1, 3, 5].map((minutes) => ({
  minutes,
  button: document.querySelector(`#preset-${minutes}`),
}));

const DEFAULT_MINUTES = 3;
const MIN_MINUTES = 0;
const MAX_MINUTES = 180;
const MIN_SECONDS = 0;
const MAX_SECONDS = 59;

let remainingSeconds = DEFAULT_MINUTES * 60;
let timerId = null;
let finishTime = null;

// 秒数を「分:秒」の形（例: 3:05）に直して画面へ表示します。
function updateDisplay() {
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  display.textContent = `${minutes}:${String(seconds).padStart(2, "0")}`;

  // 1秒から60秒までは注意表示にし、終了時（0秒）とは重ならないようにします。
  const isLastMinute = remainingSeconds >= 1 && remainingSeconds <= 60;
  displayArea.classList.toggle("display-area-warning", isLastMinute);
  message.textContent = isLastMinute ? "残り1分です" : "";
}

// 分と秒を入力範囲内の整数に整えます。合計0秒や不正な値の場合は初期値の3分にします。
function getValidDuration() {
  const enteredMinutes = Number(minutesInput.value);
  const enteredSeconds = Number(secondsInput.value);

  if (!Number.isFinite(enteredMinutes) || !Number.isFinite(enteredSeconds)) {
    return { minutes: DEFAULT_MINUTES, seconds: 0 };
  }

  const minutes = Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, Math.floor(enteredMinutes)));
  const seconds = Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.floor(enteredSeconds)));

  return minutes === 0 && seconds === 0
    ? { minutes: DEFAULT_MINUTES, seconds: 0 }
    : { minutes, seconds };
}

function applyInputDuration() {
  const duration = getValidDuration();
  minutesInput.value = duration.minutes;
  secondsInput.value = duration.seconds;
  remainingSeconds = duration.minutes * 60 + duration.seconds;
}

function setRunningState(isRunning) {
  startButton.disabled = isRunning;
  pauseButton.disabled = !isRunning;
  minutesInput.disabled = isRunning;
  secondsInput.disabled = isRunning;
  presetButtons.forEach(({ button }) => {
    button.disabled = isRunning;
  });
}

// プリセットは時間を設定するだけで、カウントダウンは開始しません。
function applyPreset(minutes) {
  if (timerId !== null) return;

  minutesInput.value = minutes;
  secondsInput.value = 0;
  remainingSeconds = minutes * 60;
  finishTime = null;
  updateDisplay();
  setRunningState(false);
}

function finishTimer() {
  clearInterval(timerId);
  timerId = null;
  finishTime = null;
  remainingSeconds = 0; // 0未満にならないよう、終了時は必ず0にします。
  updateDisplay();
  message.textContent = "時間です！";
  setRunningState(false);
}

// この関数が現在時刻と終了時刻を比べ、残り時間を1秒単位で数えます。
function tick() {
  remainingSeconds = Math.max(0, Math.ceil((finishTime - Date.now()) / 1000));
  updateDisplay();

  if (remainingSeconds === 0) {
    finishTimer();
  }
}

function startTimer() {
  if (timerId !== null) return;

  // 終了後にもう一度「開始」したときは、入力した時間から始め直します。
  if (remainingSeconds === 0) {
    applyInputDuration();
  }

  finishTime = Date.now() + remainingSeconds * 1000;
  timerId = setInterval(tick, 250);
  setRunningState(true);
}

function pauseTimer() {
  if (timerId === null) return;

  // 押した瞬間の時間を反映してから、繰り返し処理を止めます。
  tick();
  clearInterval(timerId);
  timerId = null;
  finishTime = null;
  setRunningState(false);
}

function resetTimer() {
  clearInterval(timerId);
  timerId = null;
  finishTime = null;

  applyInputDuration();
  updateDisplay();
  setRunningState(false);
}

startButton.addEventListener("click", startTimer);
pauseButton.addEventListener("click", pauseTimer);
resetButton.addEventListener("click", resetTimer);
presetButtons.forEach(({ minutes, button }) => {
  button.addEventListener("click", () => applyPreset(minutes));
});

// 入力を変更したときも、開始前ならすぐに表示へ反映します。
minutesInput.addEventListener("change", resetTimer);
secondsInput.addEventListener("change", resetTimer);

updateDisplay();
