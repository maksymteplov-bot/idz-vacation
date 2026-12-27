// Дні тижня (getUTCDay(): 0 = неділя)
const DAYS_UK = ["неділя", "понеділок", "вівторок", "середа", "четвер", "п’ятниця", "субота"];

// Державні свята України (місяць, день, назва)
const UA_HOLIDAYS = [
    { m: 1, d: 1, name: "Новий рік" },
    { m: 3, d: 8, name: "Міжнародний жіночий день" },
    { m: 5, d: 1, name: "День праці" },
    { m: 5, d: 9, name: "День перемоги над нацизмом" },
    { m: 6, d: 28, name: "День Конституції України" },
    { m: 8, d: 24, name: "День Незалежності України" },
    { m: 10, d: 14, name: "День захисників і захисниць України" },
    { m: 12, d: 25, name: "Різдво Христове" }
];

// Збережені святкові дні: "YYYY-MM-DD" -> назва свята
const holidays = new Map();

const modeSelect = document.getElementById("mode");
const startInput = document.getElementById("start-date");
const durationInput = document.getElementById("duration");
const endInput = document.getElementById("end-date");
const inclusiveCheck = document.getElementById("inclusive");

const calcBtn = document.getElementById("calc-btn");
const clearBtn = document.getElementById("clear-btn");
const errorBox = document.getElementById("error");
const warningBox = document.getElementById("warning");

const resultBox = document.getElementById("result-box");
const resultTitle = document.getElementById("result-title");
const resultMain = document.getElementById("result-main");
const resStart = document.getElementById("res-start");
const resEnd = document.getElementById("res-end");
const resDays = document.getElementById("res-days");
const resHolidays = document.getElementById("res-holidays");
const resHolidaysList = document.getElementById("res-holidays-list");

const holidayInput = document.getElementById("holiday-input");
const holidayNameInput = document.getElementById("holiday-name");
const addHolidayBtn = document.getElementById("add-holiday-btn");
const holidayMsg = document.getElementById("holiday-msg");
const loadUaBtn = document.getElementById("load-ua-btn");
const uaYearSpan = document.getElementById("ua-year");
const clearHolidaysBtn = document.getElementById("clear-holidays-btn");
const holidayList = document.getElementById("holiday-list");
const holidayEmpty = document.getElementById("holiday-empty");
const holidayCount = document.getElementById("holiday-count");

// --- Робота з датами у UTC (без зсувів часового поясу) ---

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

function getActiveYear() {
    const dt = parseDate(startInput.value) || parseDate(endInput.value);
    return dt ? dt.getUTCFullYear() : 2020;
}

// --- Три основні функції розрахунку ---

function calcDuration(start, end, inclusive) {
    const lastDay = inclusive ? end : addDays(end, -1);
    let days = 0;
    const matched = [];

    for (let d = start; d <= lastDay; d = addDays(d, 1)) {
        const iso = toIso(d);
        if (holidays.has(iso)) {
            matched.push(`${toDisplay(d)} (${holidays.get(iso)})`);
        } else {
            days++;
        }
    }
    return { days, matched };
}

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

// --- Інтерфейс ---

function updateMode() {
    const mode = modeSelect.value;
    startInput.disabled = mode === "start";
    durationInput.disabled = mode === "duration";
    endInput.disabled = mode === "end";
    errorBox.hidden = true;
}

function showResult(start, end, inclusive) {
    const { days, matched } = calcDuration(start, end, inclusive);
    const mode = modeSelect.value;

    if (mode === "duration") {
        resultTitle.textContent = "Тривалість відпустки";
        resultMain.textContent = `${days} дн.`;
    } else if (mode === "end") {
        resultTitle.textContent = "Дата завершення";
        resultMain.textContent = `${toDisplay(end)} (${DAYS_UK[end.getUTCDay()]})`;
    } else {
        resultTitle.textContent = "Дата початку";
        resultMain.textContent = `${toDisplay(start)} (${DAYS_UK[start.getUTCDay()]})`;
    }

    resStart.textContent = `${toDisplay(start)} (${DAYS_UK[start.getUTCDay()]})`;
    resEnd.textContent = `${toDisplay(end)} (${DAYS_UK[end.getUTCDay()]})`;
    resDays.textContent = `${days} дн.`;
    resHolidays.textContent = String(matched.length);

    if (matched.length > 0) {
        resHolidaysList.textContent = `Виключені свята: ${matched.join(", ")}.`;
        resHolidaysList.hidden = false;
    } else {
        resHolidaysList.hidden = true;
    }
    resultBox.hidden = false;

    // Попередження про неділю (не блокує розрахунок)
    const warnings = [];
    if (isSunday(start)) {
        warnings.push(`Дата початку (${toDisplay(start)}) припадає на неділю.`);
    }
    if (isSunday(end)) {
        warnings.push(`Дата завершення (${toDisplay(end)}) припадає на неділю.`);
    }
    if (warnings.length > 0) {
        warningBox.textContent = "⚠ Увага! " + warnings.join(" ");
        warningBox.hidden = false;
    } else {
        warningBox.hidden = true;
    }
}

function calculate() {
    errorBox.hidden = true;
    resultBox.hidden = true;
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
        durationInput.value = calcDuration(start, end, inclusive).days;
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
    } else {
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
    const entries = Array.from(holidays.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    holidayCount.textContent = String(entries.length);
    holidayEmpty.hidden = entries.length > 0;
    holidayList.innerHTML = "";

    for (const [iso, name] of entries) {
        const li = document.createElement("li");
        const span = document.createElement("span");
        const dateEl = document.createElement("span");
        dateEl.className = "holiday-date";
        dateEl.textContent = toDisplay(parseDate(iso));
        span.appendChild(dateEl);
        span.appendChild(document.createTextNode(` — ${name}`));

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn-ghost";
        delBtn.textContent = "×";
        delBtn.addEventListener("click", () => {
            holidays.delete(iso);
            renderHolidays();
            if (!resultBox.hidden) calculate();
        });

        li.appendChild(span);
        li.appendChild(delBtn);
        holidayList.appendChild(li);
    }
}

// --- Обробники подій ---

modeSelect.addEventListener("change", updateMode);
calcBtn.addEventListener("click", calculate);
startInput.addEventListener("change", () => { uaYearSpan.textContent = String(getActiveYear()); });
endInput.addEventListener("change", () => { uaYearSpan.textContent = String(getActiveYear()); });

clearBtn.addEventListener("click", () => {
    startInput.value = "";
    durationInput.value = "";
    endInput.value = "";
    resultBox.hidden = true;
    warningBox.hidden = true;
    errorBox.hidden = true;
    uaYearSpan.textContent = String(getActiveYear());
});

addHolidayBtn.addEventListener("click", () => {
    if (!holidayInput.value) {
        holidayMsg.textContent = "Оберіть дату свята перед додаванням.";
        holidayMsg.hidden = false;
        return;
    }
    holidayMsg.hidden = true;
    const name = holidayNameInput.value.trim() || "Святковий день";
    holidays.set(holidayInput.value, name);
    holidayInput.value = "";
    holidayNameInput.value = "";
    renderHolidays();
    if (!resultBox.hidden) calculate();
});

loadUaBtn.addEventListener("click", () => {
    holidayMsg.hidden = true;
    const y = getActiveYear();
    for (const h of UA_HOLIDAYS) {
        const iso = `${y}-${String(h.m).padStart(2, "0")}-${String(h.d).padStart(2, "0")}`;
        holidays.set(iso, h.name);
    }
    renderHolidays();
    if (!resultBox.hidden) calculate();
});

clearHolidaysBtn.addEventListener("click", () => {
    holidayMsg.hidden = true;
    holidays.clear();
    renderHolidays();
    if (!resultBox.hidden) calculate();
});

updateMode();
renderHolidays();
