//log js dehors car sinon impossible a lire



let allLogs = [];
let startTime = new Date();
let userId = 'user_' + Date.now();

function generateRandomID() {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const nums = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    const letter = letters[Math.floor(Math.random() * letters.length)];
    return letter + nums;
}

function getEventTimestamp(date) {
    return date.toISOString().slice(0, 19).replace('T', ' ');
}

function getHeaderTimestamp(date) {
    return date.toLocaleString('en-CA', { //english format
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
        hour12: false
    });
}

function bindKeyLogging(selector) {
    const keyMap = {
        'Backspace': 'BackSpace',
        ' ': 'Space'
    };

    $(selector).on('keydown', function (e) {
    let keyName = keyMap[e.key] || e.key;
    if (keyName === 'Dead') {
        keyName = e.code; // eviter dead name event
    }
    logKeyPress(this.id, keyName);
});

}

function addToLog(widgetName, action = '', detail = '', isFinalSubmit = false) {
    const timestamp = getEventTimestamp(new Date());
    let logLine = '';

    if (action === 'FocusIn') {
        logLine = `${widgetName} - FocusIn - ${timestamp}`;
    } else if (action === 'Toggled') {
        logLine = `${widgetName} - Toggled - ${detail} - ${timestamp}`;
    } else if (widgetName === 'Form' && action === 'Started') {
        logLine = `Form - Started - ${timestamp}`;
    } else if (widgetName === 'form' && action === 'End') {
        logLine = `form - End - ${timestamp}`;
    } else if (isFinalSubmit && detail.startsWith('ID:')) {
        logLine = `Save clicked - ${detail} - ${timestamp}`;
    } else if (!action && !detail) {
        logLine = `${widgetName} - ${timestamp}`;
    } else {
        logLine = `${widgetName} - ${action}`;
        if (detail) logLine += ` - ${detail}`;
        logLine += ` - ${timestamp}`;
    }

        allLogs.push(logLine);
        console.log(logLine);
    }

    function startForm() {
        addToLog('Form', 'Started');
    }

    function destroyForm() {
        addToLog('form', 'End');
    }

    function logFocusIn(widgetName) {
        addToLog(widgetName, 'FocusIn');
    }

    function logKeyPress(widgetName, key) {
        addToLog(widgetName, 'Key', key);
    }

function logTextInput(widgetName, text) {
    for (let char of text) {
        if (char === char.toUpperCase() && /[A-Z]/.test(char)) {
            logKeyPress(widgetName, 'Shift_R');
        }
        logKeyPress(widgetName, char);
    }
}


/////for numbers because we hav arrows for number

function setupNumberInputLogging(selector, logName = null) {
    $(selector).each(function () {
        let previousValue = this.value;

        $(this).on('focus', function () {
            previousValue = this.value;
        });

        $(this).on('blur', function () {
            if (this.value !== previousValue) {
                const name = logName || (this.name ? this.name : 'number_input');
                addToLog(name, 'Selection', this.value);
                previousValue = this.value;
            }
        });
    });
}



function logPaste(widgetName) {
    logKeyPress(widgetName, 'Control_L');
    logKeyPress(widgetName, 'v');
}

function logComboboxSelected(widgetName, value) {
    addToLog(widgetName, 'ComboboxSelected', value);
}


function logToggled(widgetName, isChecked) {
    let action = "";
    if (isChecked){
        action="Checked";
    }else {
        action="Unchecked";
    }
    addToLog(widgetName, action);
}

function logAndToggleEntriesPopup(list, refreshFn) {
    if (!list.length) return;
    $('#entriespopup').addClass('show');
    $('#entryList').css('display', 'block');
    refreshFn();

    // AUTOMATIC DETECTION based on page
    const isHR = window.location.pathname.includes("form-HR");
    if (isHR) {
        logNamedAction('View records clicked');
    } else {
        logButtonRelease('toggleEntries', 'View records clicked');
    }
}


function logButtonRelease(widgetName, value = '') {
    addToLog(widgetName, 'ButtonRelease', value);
}

    function logNamedAction(message) {
        const timestamp = getEventTimestamp(new Date());
        const line = `${message} - ${timestamp}`;
        allLogs.push(line);
        console.log(line);
    }



function logDateSelected(widgetName, date) {
    addToLog(widgetName, 'Selection', date);
}

function logAddOverallFeedbackClicked() {
    addToLog('addFeedback', 'ButtonRelease', 'Add overall feedback clicked');
}

function logSaveOverallFeedback(comment) {
    const cleaned = comment.replace(/\r?\n|\r/g, ' ').trim();
    addToLog(`Overall feedback saved: ${cleaned}`);
}


function saveForm() {
    const recordId = generateRandomID();
    addToLog('Save', 'ButtonRelease', `ID: ${recordId}`);
    return recordId;
}

function logViewRecords() {
    addToLog('ViewRecords', 'ButtonRelease');
}

function logAddFeedback() {
    addToLog('AddFeedback', 'ButtonRelease');
}

function logSaveFeedback(recordId, details) {
    addToLog('Feedback', 'Saved', `ID: ${recordId} - ${details}`);
}

function logSubmitRecords() {
    addToLog('SubmitRecords', 'ButtonRelease');
}

    function logSubmitConfirmed(recordId = null) {
        const idPart = recordId ? `ID: ${recordId}` : `ID: ${generateRandomID()}`;
        addToLog('form', 'FormSubmit', idPart, true);

    }

function downloadLog() {
    const content = allLogs.join('\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `log_${userId}_${Date.now()}.log`;
    a.click();
    URL.revokeObjectURL(url);
}

//POUR
function setupFocusLogging(selectorMappings) {
    Object.keys(selectorMappings).forEach(selector => {
        $(selector).on('focusin', function() {
            const logName = selectorMappings[selector] || this.id;
            logFocusIn(logName);
        });
    });
}


function setupDateLogging(selector, logName) {
    $(selector).on('change', function() {

        if (this.value) {
            logDateSelected(logName, this.value);
        }
    });
}

function setupCheckboxLogging(selector, logName = null) {
    $(selector).on('change', function() {
        const action = this.checked ? 'Checked' : 'Unchecked';
        const name = logName || (this.name ? this.name : this.value);
        const detail = (this.value && this.value !== 'on') ? this.value : '';

        if (detail) {
        addToLog(name, action, detail);
        } else {
        addToLog(name, action);
        }
    });
}

function setupRadioLogging(selector, logName) {
    $(selector).on('change', function() {
        logComboboxSelected(logName, this.value);
    });
}
function setupSliderLogging(selector, logName, options = {}) {
    let focusLogged = false;
    let isActive = false;

    $(selector)
        .on('mousedown touchstart', function() {
            isActive = true;
            if (!focusLogged) {
                logFocusIn(logName);
                focusLogged = true;
            }
        })
        .on('mouseup touchend', function() {
            if (isActive) {
                const value = $(this).val();
                logComboboxSelected(logName, value);
                isActive = false;
            }
        })
        .on('focusout', function() {
            setTimeout(() => {
                focusLogged = false;
            }, options.resetDelay || 300);
        });
}
function setupEditableSelectLogging(selector, logName, positions = []) {
    let focusLogged = false;
    let lastLoggedValue = '';
    let inputTimeout = null;

    if (positions.length > 0) {
        $(selector).editableSelect();
        positions.forEach(p => $(selector).append(`<option value="${p}">${p}</option>`));
    }

    $(document).on('focusin', '.es-input', function() { //had issues because we need to focus THE INNER editableselect AREA (es)
        if (!focusLogged) {
            logFocusIn(logName);
            focusLogged = true;
            lastLoggedValue = '';
        }
    }).on('focusout', '.es-input', function() {
        setTimeout(() => {
            const isInputFocused = $('.es-input').is(':focus');
            const isListVisible = $('.es-list').is(':visible');
            const isAnyElementFocused = $('.es-input, .es-list').is(':focus'); //Very tough part to do mg
            if (!isInputFocused && !isListVisible && !isAnyElementFocused) {
                focusLogged = false;
                lastLoggedValue = '';
            }
        }, 100);
    });

    $(document).on('input', '.es-input', function() {
        const currentValue = this.value.trim();

        if (inputTimeout) {
            clearTimeout(inputTimeout);
        }

        if (currentValue !== '' && currentValue !== lastLoggedValue) {
            inputTimeout = setTimeout(() => {
                logComboboxSelected(logName, currentValue);
                lastLoggedValue = currentValue;
                inputTimeout = null;
            }, 300);
        }
    });



    $(selector).on('select.editable-select', function(e, li) {
        if (li && li.text) {
            const selectedValue = li.text();
            if (selectedValue.trim() !== '') {
                logComboboxSelected(logName, selectedValue);
            }
        }
    });
}

function setupCommentsPopup(toggleSelector, popupSelector, saveSelector, textareaSelector, targetSelector) {
    $(toggleSelector).on('click', function() {
        $(popupSelector).addClass('show');
        addToLog('Add overall feedback clicked', '', '', false);
    });

    $(saveSelector).on('click', function(e) {
        e.preventDefault();
        const comment = $(textareaSelector).val();
        $(targetSelector).val(comment);
        $(popupSelector).removeClass('show');
        logSaveOverallFeedback(comment);
    });
}


function setupEntriesPopup(toggleSelector, popupSelector, closeSelector, formDataList, refreshFunction) {
    $(toggleSelector).on('click', () => logAndToggleEntriesPopup(formDataList, refreshFunction));

    $(closeSelector).on('click', function() {
        $(popupSelector).removeClass('show');
        logButtonRelease('toggleEntries', 'Close entries popup');
    });
}

function setupCSVDownload(selector, dataList, filename = 'entries') {
    $(selector).on('click', function() {
        if (!dataList.length) return alert('Aucune donnée à télécharger.');

        const headers = Object.keys(dataList[0]).join(',');
        const rows = dataList.map(obj => Object.values(obj).map(val => `"${val}"`).join(','));
        const csv = [headers, ...rows].join('\n');

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${filename}_${Date.now()}.csv`;
        a.click();
        URL.revokeObjectURL(url);

        logButtonRelease('Download CSV', 'CSV downloaded');
    });
}

function setupFormSubmit(formSelector, dataList, getEntryFunction, resetAfterSubmit = true) {
    $(formSelector).on('submit', function(e) {
        e.preventDefault();

        const entry = getEntryFunction();
        const currentEditIndex = window.currentEditIndex || -1;

        if (currentEditIndex >= 0) {
            dataList[currentEditIndex] = entry;
            window.currentEditIndex = -1;
        } else {
            dataList.push(entry);
        }

        logSubmitConfirmed(entry.id || entry.ID);

        if (window.refreshEntryList) {
            window.refreshEntryList();
        }

        if (resetAfterSubmit) {
            const savedGlobal = $('#globalComments').val();
            this.reset();
            $('#globalComments').val(savedGlobal);
        }
    });
}

//window.addEventListener('load', startForm);
window.addEventListener('beforeunload', destroyForm);
window.addToLog = addToLog;
window.downloadLog = downloadLog;
window.startForm = startForm;
window.destroyForm = destroyForm;
window.logFocusIn = logFocusIn;
window.logKeyPress = logKeyPress;
window.logTextInput = logTextInput;
window.logPaste = logPaste;
window.logComboboxSelected = logComboboxSelected;
window.logToggled = logToggled;
window.logButtonRelease = logButtonRelease;
window.logDateSelected = logDateSelected;
window.saveForm = saveForm;
window.logViewRecords = logViewRecords;
window.logAddFeedback = logAddFeedback;
window.logSaveFeedback = logSaveFeedback;
window.logSubmitRecords = logSubmitRecords;
window.logSubmitConfirmed = logSubmitConfirmed;
window.bindKeyLogging = bindKeyLogging;
window.logAndToggleEntriesPopup = logAndToggleEntriesPopup;

window.setupFocusLogging = setupFocusLogging;
window.setupDateLogging = setupDateLogging;
window.setupCheckboxLogging = setupCheckboxLogging;
window.setupRadioLogging = setupRadioLogging;
window.setupSliderLogging = setupSliderLogging;
window.setupEditableSelectLogging = setupEditableSelectLogging;
window.setupCommentsPopup = setupCommentsPopup;
window.setupEntriesPopup = setupEntriesPopup;
window.setupCSVDownload = setupCSVDownload;
window.setupFormSubmit = setupFormSubmit;