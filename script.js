(() => {
    "use strict";

    const DAYS_UK = [
        "неділя",
        "понеділок",
        "вівторок",
        "середа",
        "четвер",
        "п’ятниця",
        "субота"
    ];

    const UA_HOLIDAYS_TEMPLATE = [
        { month: 1, day: 1, name: "Новий рік" },
        { month: 3, day: 8, name: "Міжнародний жіночий день" },
        { month: 5, day: 1, name: "День праці" },
        { month: 5, day: 9, name: "День перемоги над нацизмом" },
        { month: 6, day: 28, name: "День Конституції України" },
        { month: 8, day: 24, name: "День Незалежності України" },
        { month: 10, day: 14, name: "День захисників і захисниць України" },
        { month: 12, day: 25, name: "Різдво Христове" }
    ];

    const state = {
        mode: "duration", // "duration" | "end" | "start"
        holidays: new Map() // "YYYY-MM-DD" -> string (name)
    };

    const form = document.getElementById("vacation-form");
    const modeButtons = document.querySelectorAll(".mode-btn");
    const startInput = document.getElementById("start-date");
    const durationInput = document.getElementById("duration-days");
    const endInput = document.getElementById("end-date");
    const inclusiveToggle = document.getElementById("inclusive-toggle");

    const tagStart = document.getElementById("tag-start");
    const tagDuration = document.getElementById("tag-duration");
    const tagEnd = document.getElementById("tag-end");

    const clearBtn = document.getElementById("clear-btn");
    const errorBox = document.getElementById("error-box");

    const holidayDateInput = document.getElementById("holiday-date");
    const holidayNameInput = document.getElementById("holiday-name");
    const addHolidayBtn = document.getElementById("add-holiday-btn");
    const loadUaHolidaysBtn = document.getElementById("load-ua-holidays-btn");
    const uaHolidaysYearLabel = document.getElementById("ua-holidays-year");
    const clearHolidaysBtn = document.getElementById("clear-holidays-btn");
    const holidaysList = document.getElementById("holidays-list");
    const holidaysEmpty = document.getElementById("holidays-empty");
    const holidaysCount = document.getElementById("holidays-count");

    const resultSection = document.getElementById("result-section");
    const sundayWarnings = document.getElementById("sunday-warnings");
    const resultPrimaryLabel = document.getElementById("result-primary-label");
    const resultPrimaryValue = document.getElementById("result-primary-value");
    const resStart = document.getElementById("res-start");
    const resStartDow = document.getElementById("res-start-dow");
    const resEnd = document.getElementById("res-end");
    const resEndDow = document.getElementById("res-end-dow");
    const resDuration = document.getElementById("res-duration");
    const resInclusiveNote = document.getElementById("res-inclusive-note");
    const resCalendarDays = document.getElementById("res-calendar-days");
    const resHolidaysNote = document.getElementById("res-holidays-note");
    const matchedHolidaysBox = document.getElementById("matched-holidays-box");
    const matchedHolidaysList = document.getElementById("matched-holidays-list");

    const presetButtons = document.querySelectorAll(".preset-btn");

    // --- Date utilities (UTC-based to prevent DST shifts) ---

    function parseIsoDate(iso) {
        if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
            return null;
        }
        const [y, m, d] = iso.split("-").map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        if (
            dt.getUTCFullYear() !== y ||
            dt.getUTCMonth() !== m - 1 ||
            dt.getUTCDate() !== d
        ) {
            return null;
        }
        return dt;
    }

    function toIsoDate(dt) {
        const y = dt.getUTCFullYear();
        const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
        const d = String(dt.getUTCDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }

    function formatDisplayDate(dt) {
        const d = String(dt.getUTCDate()).padStart(2, "0");
        const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
        const y = dt.getUTCFullYear();
        return `${d}.${m}.${y}`;
    }

    function addDays(dt, delta) {
        return new Date(dt.getTime() + delta * 86400000);
    }

    function isSunday(dt) {
        return dt.getUTCDay() === 0;
    }

    function getDayName(dt) {
        return DAYS_UK[dt.getUTCDay()];
    }

    function pluralDays(n) {
        const abs = Math.abs(n) % 100;
        const last = abs % 10;
        if (abs >= 11 && abs <= 19) return `${n} днів`;
        if (last === 1) return `${n} день`;
        if (last >= 2 && last <= 4) return `${n} дні`;
        return `${n} днів`;
    }

    // --- Core calculation logic ---

    function getActiveYear() {
        const startDt = parseIsoDate(startInput.value);
        if (startDt) return startDt.getUTCFullYear();
        const endDt = parseIsoDate(endInput.value);
        if (endDt) return endDt.getUTCFullYear();
        return new Date().getFullYear();
    }

    function updateUaHolidayYearLabel() {
        uaHolidaysYearLabel.textContent = String(getActiveYear());
    }

    function isHoliday(dt) {
        return state.holidays.has(toIsoDate(dt));
    }

    function collectRangeDetails(startDt, endDt, inclusive) {
        const effectiveEnd = inclusive ? endDt : addDays(endDt, -1);
        let calendarDays = 0;
        let vacationDays = 0;
        const matchedHolidays = [];

        let cursor = new Date(startDt.getTime());
        while (cursor.getTime() <= effectiveEnd.getTime()) {
            calendarDays += 1;
            const iso = toIsoDate(cursor);
            if (state.holidays.has(iso)) {
                matchedHolidays.push({
                    iso,
                    display: formatDisplayDate(cursor),
                    name: state.holidays.get(iso) || "Святковий день"
                });
            } else {
                vacationDays += 1;
            }
            cursor = addDays(cursor, 1);
        }

        return { calendarDays, vacationDays, matchedHolidays };
    }

    function calculateEndDate(startDt, duration, inclusive) {
        let counted = 0;
        let cursor = new Date(startDt.getTime());
        let guard = 0;
        const maxSteps = duration + state.holidays.size + 4000;

        while (counted < duration && guard < maxSteps) {
            if (!isHoliday(cursor)) {
                counted += 1;
            }
            if (counted < duration) {
                cursor = addDays(cursor, 1);
            }
            guard += 1;
        }

        return inclusive ? cursor : addDays(cursor, 1);
    }

    function calculateStartDate(endDt, duration, inclusive) {
        let counted = 0;
        let cursor = inclusive ? new Date(endDt.getTime()) : addDays(endDt, -1);
        let guard = 0;
        const maxSteps = duration + state.holidays.size + 4000;

        while (counted < duration && guard < maxSteps) {
            if (!isHoliday(cursor)) {
                counted += 1;
            }
            if (counted < duration) {
                cursor = addDays(cursor, -1);
            }
            guard += 1;
        }

        return cursor;
    }

    // --- UI helpers ---

    function showError(message) {
        errorBox.textContent = message;
        errorBox.hidden = false;
    }

    function clearError() {
        errorBox.textContent = "";
        errorBox.hidden = true;
    }

    function setMode(mode) {
        state.mode = mode;
        clearError();

        modeButtons.forEach((btn) => {
            const active = btn.dataset.mode === mode;
            btn.classList.toggle("active", active);
            btn.setAttribute("aria-selected", String(active));
        });

        const config = {
            duration: {
                start: false,
                duration: true,
                end: false
            },
            end: {
                start: false,
                duration: false,
                end: true
            },
            start: {
                start: true,
                duration: false,
                end: false
            }
        }[mode];

        startInput.disabled = config.start;
        durationInput.disabled = config.duration;
        endInput.disabled = config.end;

        updateTag(tagStart, config.start);
        updateTag(tagDuration, config.duration);
        updateTag(tagEnd, config.end);
    }

    function updateTag(tagEl, isTarget) {
        tagEl.textContent = isTarget ? "Розраховується" : "Відоме";
        tagEl.classList.toggle("target", isTarget);
    }

    function renderHolidays() {
        const sorted = Array.from(state.holidays.entries()).sort((a, b) =>
            a[0].localeCompare(b[0])
        );

        holidaysCount.textContent = String(sorted.length);
        holidaysEmpty.hidden = sorted.length > 0;
        holidaysList.innerHTML = "";

        sorted.forEach(([iso, name]) => {
            const dt = parseIsoDate(iso);
            const li = document.createElement("li");
            li.className = "holiday-item";

            const info = document.createElement("div");
            info.className = "holiday-item-info";

            const dateSpan = document.createElement("span");
            dateSpan.className = "holiday-item-date";
            dateSpan.textContent = dt ? formatDisplayDate(dt) : iso;
            info.appendChild(dateSpan);

            if (name) {
                const nameSpan = document.createElement("span");
                nameSpan.className = "holiday-item-name";
                nameSpan.textContent = `— ${name}`;
                info.appendChild(nameSpan);
            }

            const removeBtn = document.createElement("button");
            removeBtn.type = "button";
            removeBtn.className = "holiday-remove";
            removeBtn.setAttribute("aria-label", `Видалити свято ${dateSpan.textContent}`);
            removeBtn.textContent = "×";
            removeBtn.addEventListener("click", () => {
                state.holidays.delete(iso);
                renderHolidays();
                if (!resultSection.hidden) {
                    runCalculation(true);
                }
            });

            li.appendChild(info);
            li.appendChild(removeBtn);
            holidaysList.appendChild(li);
        });
    }

    function renderResult(startDt, endDt, inclusive) {
        const details = collectRangeDetails(startDt, endDt, inclusive);

        // Update the target input with calculated value
        if (state.mode === "duration") {
            durationInput.value = String(details.vacationDays);
            resultPrimaryLabel.textContent = "Тривалість відпустки:";
            resultPrimaryValue.textContent = pluralDays(details.vacationDays);
        } else if (state.mode === "end") {
            endInput.value = toIsoDate(endDt);
            resultPrimaryLabel.textContent = "Дата завершення відпустки:";
            resultPrimaryValue.textContent = `${formatDisplayDate(endDt)} (${getDayName(endDt)})`;
        } else {
            startInput.value = toIsoDate(startDt);
            resultPrimaryLabel.textContent = "Дата початку відпустки:";
            resultPrimaryValue.textContent = `${formatDisplayDate(startDt)} (${getDayName(startDt)})`;
        }

        // Sunday warnings (non-blocking)
        const warnings = [];
        if (isSunday(startDt)) {
            warnings.push(
                `Увага: дата початку відпустки (${formatDisplayDate(startDt)}) припадає на неділю.`
            );
        }
        if (isSunday(endDt)) {
            warnings.push(
                `Увага: дата завершення відпустки (${formatDisplayDate(endDt)}) припадає на неділю.`
            );
        }

        sundayWarnings.innerHTML = "";
        if (warnings.length > 0) {
            warnings.forEach((text) => {
                const div = document.createElement("div");
                div.className = "alert alert-warning";
                div.textContent = `⚠ ${text}`;
                sundayWarnings.appendChild(div);
            });
            sundayWarnings.hidden = false;
        } else {
            sundayWarnings.hidden = true;
        }

        // Summary stats
        resStart.textContent = formatDisplayDate(startDt);
        resStartDow.textContent = getDayName(startDt);
        resStartDow.classList.toggle("is-sunday", isSunday(startDt));

        resEnd.textContent = formatDisplayDate(endDt);
        resEndDow.textContent = getDayName(endDt);
        resEndDow.classList.toggle("is-sunday", isSunday(endDt));

        resDuration.textContent = pluralDays(details.vacationDays);
        resInclusiveNote.textContent = inclusive
            ? "дати початку і завершення включно"
            : "без урахування дня завершення";

        resCalendarDays.textContent = pluralDays(details.calendarDays);
        resHolidaysNote.textContent =
            details.matchedHolidays.length > 0
                ? `виключено свят: ${details.matchedHolidays.length}`
                : "свят у періоді немає";

        if (details.matchedHolidays.length > 0) {
            matchedHolidaysList.innerHTML = "";
            details.matchedHolidays.forEach((h) => {
                const li = document.createElement("li");
                li.textContent = `${h.display} — ${h.name}`;
                matchedHolidaysList.appendChild(li);
            });
            matchedHolidaysBox.hidden = false;
        } else {
            matchedHolidaysBox.hidden = true;
        }

        resultSection.hidden = false;
    }

    function runCalculation(silent = false) {
        clearError();
        const inclusive = inclusiveToggle.checked;

        if (state.mode === "duration") {
            const startDt = parseIsoDate(startInput.value);
            const endDt = parseIsoDate(endInput.value);

            if (!startDt || !endDt) {
                if (!silent) showError("Вкажіть обидві дати: початку та завершення відпустки.");
                return;
            }
            if (inclusive && endDt.getTime() < startDt.getTime()) {
                if (!silent) showError("Дата завершення не може бути раніше за дату початку.");
                return;
            }
            if (!inclusive && endDt.getTime() <= startDt.getTime()) {
                if (!silent) showError("При невключному режимі дата завершення має бути пізніше за дату початку.");
                return;
            }

            renderResult(startDt, endDt, inclusive);
            return;
        }

        const durationVal = Number(durationInput.value);
        if (!Number.isInteger(durationVal) || durationVal < 1 || durationVal > 3650) {
            if (!silent) showError("Введіть коректну тривалість відпустки — ціле число від 1 до 3650 днів.");
            return;
        }

        if (state.mode === "end") {
            const startDt = parseIsoDate(startInput.value);
            if (!startDt) {
                if (!silent) showError("Вкажіть дату початку відпустки.");
                return;
            }
            const endDt = calculateEndDate(startDt, durationVal, inclusive);
            renderResult(startDt, endDt, inclusive);
            return;
        }

        if (state.mode === "start") {
            const endDt = parseIsoDate(endInput.value);
            if (!endDt) {
                if (!silent) showError("Вкажіть дату завершення відпустки.");
                return;
            }
            const startDt = calculateStartDate(endDt, durationVal, inclusive);
            renderResult(startDt, endDt, inclusive);
        }
    }

    // --- Event listeners ---

    modeButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            setMode(btn.dataset.mode);
        });
    });

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        runCalculation(false);
    });

    [startInput, endInput].forEach((input) => {
        input.addEventListener("change", updateUaHolidayYearLabel);
    });

    inclusiveToggle.addEventListener("change", () => {
        if (!resultSection.hidden) {
            runCalculation(true);
        }
    });

    clearBtn.addEventListener("click", () => {
        startInput.value = "";
        durationInput.value = "";
        endInput.value = "";
        clearError();
        resultSection.hidden = true;
        updateUaHolidayYearLabel();
    });

    addHolidayBtn.addEventListener("click", () => {
        const iso = holidayDateInput.value;
        const dt = parseIsoDate(iso);
        if (!dt) {
            showError("Оберіть коректну дату святкового дня для додавання.");
            return;
        }
        clearError();
        const name = holidayNameInput.value.trim() || "Святковий день";
        state.holidays.set(iso, name);
        holidayDateInput.value = "";
        holidayNameInput.value = "";
        renderHolidays();
        if (!resultSection.hidden) {
            runCalculation(true);
        }
    });

    loadUaHolidaysBtn.addEventListener("click", () => {
        const year = getActiveYear();
        UA_HOLIDAYS_TEMPLATE.forEach(({ month, day, name }) => {
            const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            state.holidays.set(iso, name);
        });
        renderHolidays();
        if (!resultSection.hidden) {
            runCalculation(true);
        }
    });

    clearHolidaysBtn.addEventListener("click", () => {
        state.holidays.clear();
        renderHolidays();
        if (!resultSection.hidden) {
            runCalculation(true);
        }
    });

    presetButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = btn.dataset.preset;
            inclusiveToggle.checked = true;
            state.holidays.clear();

            if (preset === "ex1") {
                setMode("duration");
                startInput.value = "2020-02-01";
                endInput.value = "2020-02-08";
            } else if (preset === "ex2") {
                setMode("duration");
                startInput.value = "2020-09-28";
                endInput.value = "2020-10-04";
            } else if (preset === "ex3") {
                setMode("duration");
                startInput.value = "2020-07-03";
                endInput.value = "2020-08-28";
                state.holidays.set("2020-08-24", "День Незалежності України");
            }

            updateUaHolidayYearLabel();
            renderHolidays();
            runCalculation(false);
        });
    });

    // Init
    setMode("duration");
    updateUaHolidayYearLabel();
    renderHolidays();
})();
