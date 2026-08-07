const minutesInput = document.querySelector("#minutes");
const display = document.querySelector("#display");
const message = document.querySelector("#message");
const startButton = document.querySelector("#start");
const pauseButton = document.querySelector("#pause");
const resetButton = document.querySelector("#reset");

const DEFAULT_MINUTES = 3;
const MIN_MINUTES = 1;
const MAX_MINUTES = 180;

let remainingSeconds = DEFAULT_MINUTES * 60;
let timerId = null;
let finishTime = null;

// 秒数を「分:秒」の形（例: 3:05）に直して画面へ表示します。
function updateDisplay() {
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  display.textContent = `${minutes}:${String(seconds).padStart(2, "0")}`;
}

// 入力値を1〜180の整数に整えます。不正な値の場合は初期値の3分にします。
function getValidMinutes() {
  const enteredMinutes = Number(minutesInput.value);

  if (!Number.isFinite(enteredMinutes)) {
    return DEFAULT_MINUTES;
  }

  return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, Math.floor(enteredMinutes)));
}

function setRunningState(isRunning) {
  startButton.disabled = isRunning;
  pauseButton.disabled = !isRunning;
  minutesInput.disabled = isRunning;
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

  // 終了後にもう一度「開始」したときは、入力した分数から始め直します。
  if (remainingSeconds === 0) {
    const selectedMinutes = getValidMinutes();
    minutesInput.value = selectedMinutes;
    remainingSeconds = selectedMinutes * 60;
  }

  message.textContent = "";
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

  const selectedMinutes = getValidMinutes();
  minutesInput.value = selectedMinutes;
  remainingSeconds = selectedMinutes * 60;
  message.textContent = "";
  updateDisplay();
  setRunningState(false);
}

startButton.addEventListener("click", startTimer);
pauseButton.addEventListener("click", pauseTimer);
resetButton.addEventListener("click", resetTimer);

// 入力を変更したときも、開始前ならすぐに表示へ反映します。
minutesInput.addEventListener("change", resetTimer);

updateDisplay();
