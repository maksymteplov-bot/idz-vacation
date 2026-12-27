// Список святкових днів у форматі "YYYY-MM-DD"
const holidays = new Set();

const modeSelect = document.getElementById("mode");
const startInput = document.getElementById("start-date");
const durationInput = document.getElementById("duration");
const endInput = document.getElementById("end-date");
const inclusiveCheck = document.getElementById("inclusive");

const calcBtn = document.getElementById("calc-btn");
const clearBtn = document.getElementById("clear-btn");
const outputBox = document.getElementById("output");
const warningBox = document.getElementById("warning");
const errorBox = document.getElementById("error");

const holidayInput = document.getElementById("holiday-input");
const addHolidayBtn = document.getElementById("add-holiday-btn");
const holidayList = document.getElementById("holiday-list");

// --- Допоміжні функції для роботи з датами (у UTC, без зсувів часового поясу) ---

function parseDate(str) {
    if (!str) return null;
    const [y, m, d] = str.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d));
}

function toIso(date) {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    const d = String(date.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function toDisplay(date) {
    const d = String(date.getUTCDate()).padStart(2, "0");
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    const y = date.getUTCFullYear();
    return `${d}.${m}.${y}`;
}

function addDays(date, n) {
    return new Date(date.getTime() + n * 86400000);
}

function isSunday(date) {
    return date.getUTCDay() === 0;
}

// --- Основні функції розрахунку ---

// 1. Розрахунок тривалості за датами початку та завершення
function calcDuration(start, end, inclusive) {
    const lastDay = inclusive ? end : addDays(end, -1);
    let days = 0;
    let skippedHolidays = 0;

    for (let d = start; d <= lastDay; d = addDays(d, 1)) {
        if (holidays.has(toIso(d))) {
            skippedHolidays++;
        } else {
            days++;
        }
    }
    return { days, skippedHolidays };
}

// 2. Розрахунок дати завершення за датою початку та тривалістю
function calcEndDate(start, duration, inclusive) {
    let counted = 0;
    let current = start;

    while (counted < duration) {
        if (!holidays.has(toIso(current))) {
            counted++;
        }
        if (counted < duration) {
            current = addDays(current, 1);
        }
    }
    return inclusive ? current : addDays(current, 1);
}

// 3. Розрахунок дати початку за датою завершення та тривалістю
function calcStartDate(end, duration, inclusive) {
    let counted = 0;
    let current = inclusive ? end : addDays(end, -1);

    while (counted < duration) {
        if (!holidays.has(toIso(current))) {
            counted++;
        }
        if (counted < duration) {
            current = addDays(current, -1);
        }
    }
    return current;
}

// --- Оновлення інтерфейсу ---

function updateMode() {
    const mode = modeSelect.value;
    startInput.disabled = mode === "start";
    durationInput.disabled = mode === "duration";
    endInput.disabled = mode === "end";
    errorBox.hidden = true;
}

function showResult(start, end, inclusive) {
    const { days, skippedHolidays } = calcDuration(start, end, inclusive);

    outputBox.textContent =
        `Відпустка: ${toDisplay(start)} – ${toDisplay(end)} | ` +
        `Тривалість: ${days} дн.` +
        (skippedHolidays > 0 ? ` (не враховано свят: ${skippedHolidays})` : "");
    outputBox.hidden = false;

    // Перевірка на неділю (тільки попередження)
    const warnings = [];
    if (isSunday(start)) {
        warnings.push(`Дата початку (${toDisplay(start)}) припадає на неділю.`);
    }
    if (isSunday(end)) {
        warnings.push(`Дата завершення (${toDisplay(end)}) припадає на неділю.`);
    }

    if (warnings.length > 0) {
        warningBox.textContent = "Увага! " + warnings.join(" ");
        warningBox.hidden = false;
    } else {
        warningBox.hidden = true;
    }
}

function calculate() {
    errorBox.hidden = true;
    outputBox.hidden = true;
    warningBox.hidden = true;

    const mode = modeSelect.value;
    const inclusive = inclusiveCheck.checked;

    if (mode === "duration") {
        const start = parseDate(startInput.value);
        const end = parseDate(endInput.value);
        if (!start || !end) {
            errorBox.textContent = "Введіть дату початку та дату завершення.";
            errorBox.hidden = false;
            return;
        }
        if ((inclusive && end < start) || (!inclusive && end <= start)) {
            errorBox.textContent = "Дата завершення має бути пізніше за дату початку.";
            errorBox.hidden = false;
            return;
        }
        const { days } = calcDuration(start, end, inclusive);
        durationInput.value = days;
        showResult(start, end, inclusive);
        return;
    }

    const duration = Number(durationInput.value);
    if (!Number.isInteger(duration) || duration < 1) {
        errorBox.textContent = "Введіть коректну тривалість (ціле число від 1).";
        errorBox.hidden = false;
        return;
    }

    if (mode === "end") {
        const start = parseDate(startInput.value);
        if (!start) {
            errorBox.textContent = "Введіть дату початку.";
            errorBox.hidden = false;
            return;
        }
        const end = calcEndDate(start, duration, inclusive);
        endInput.value = toIso(end);
        showResult(start, end, inclusive);
    } else if (mode === "start") {
        const end = parseDate(endInput.value);
        if (!end) {
            errorBox.textContent = "Введіть дату завершення.";
            errorBox.hidden = false;
            return;
        }
        const start = calcStartDate(end, duration, inclusive);
        startInput.value = toIso(start);
        showResult(start, end, inclusive);
    }
}

function renderHolidays() {
    holidayList.innerHTML = "";
    const sorted = Array.from(holidays).sort();

    for (const iso of sorted) {
        const li = document.createElement("li");
        li.textContent = toDisplay(parseDate(iso));

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "secondary";
        delBtn.textContent = "×";
        delBtn.addEventListener("click", () => {
            holidays.delete(iso);
            renderHolidays();
        });

        li.appendChild(delBtn);
        holidayList.appendChild(li);
    }
}

// --- Обробники подій ---

modeSelect.addEventListener("change", updateMode);
calcBtn.addEventListener("click", calculate);

clearBtn.addEventListener("click", () => {
    startInput.value = "";
    durationInput.value = "";
    endInput.value = "";
    outputBox.hidden = true;
    warningBox.hidden = true;
    errorBox.hidden = true;
});

addHolidayBtn.addEventListener("click", () => {
    if (!holidayInput.value) return;
    holidays.add(holidayInput.value);
    holidayInput.value = "";
    renderHolidays();
});

updateMode();
