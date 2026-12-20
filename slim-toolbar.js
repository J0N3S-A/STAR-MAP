const DEFAULT_COLORS = ["#fe019a", "#000000", "#8000f8", "#0400f8"];
const RECENT_COLORS_LIMIT = 4;
const KEYBOARD_HEIGHT_THRESHOLD = 120;
const BUTTON_MOUSE_DOWN = 'onmousedown="event.preventDefault()"';

function hslToHex(hue, saturation, lightness) {
    const normalizedHue = ((hue % 360) + 360) % 360;
    const normalizedSaturation = Math.max(0, Math.min(100, saturation)) / 100;
    const normalizedLightness = Math.max(0, Math.min(100, lightness)) / 100;
    const chroma = (1 - Math.abs(2 * normalizedLightness - 1)) * normalizedSaturation;
    const section = normalizedHue / 60;
    const secondary = chroma * (1 - Math.abs(section % 2 - 1));
    const offset = normalizedLightness - chroma / 2;
    const channels = section < 1 ? [chroma, secondary, 0]
        : section < 2 ? [secondary, chroma, 0]
            : section < 3 ? [0, chroma, secondary]
                : section < 4 ? [0, secondary, chroma]
                    : section < 5 ? [secondary, 0, chroma]
                        : [chroma, 0, secondary];
    return `#${channels.map(channel => Math.round((channel + offset) * 255).toString(16).padStart(2, "0")).join("")}`;
}

function hexToHsl(hex) {
    const value = hex.slice(1);
    const red = parseInt(value.slice(0, 2), 16) / 255;
    const green = parseInt(value.slice(2, 4), 16) / 255;
    const blue = parseInt(value.slice(4, 6), 16) / 255;
    const maximum = Math.max(red, green, blue);
    const minimum = Math.min(red, green, blue);
    const difference = maximum - minimum;
    let hue = 0;
    if (difference) {
        if (maximum === red) hue = ((green - blue) / difference) % 6;
        else if (maximum === green) hue = (blue - red) / difference + 2;
        else hue = (red - green) / difference + 4;
    }
    const lightness = (maximum + minimum) / 2;
    const saturation = difference ? difference / (1 - Math.abs(2 * lightness - 1)) : 0;
    return { hue: Math.round((hue * 60 + 360) % 360), saturation: Math.round(saturation * 100), lightness: Math.round(lightness * 100) };
}

function button(label, attributes = "") {
    return `<button type="button" ${BUTTON_MOUSE_DOWN} ${attributes}>${label}</button>`;
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

export function initializeSlimToolbar({ recentColorsKey, colorBookKey, extraButtonId, colorBookCloud } = {}) {
    if (document.getElementById("slimToolbar")) return;

    const toolbar = document.createElement("div");
    toolbar.id = "slimToolbar";
    toolbar.className = "slim-bar";
    toolbar.hidden = true;
    toolbar.setAttribute("role", "toolbar");
    toolbar.setAttribute("aria-label", "Textformatierung");
    toolbar.innerHTML = `
        <div class="slim-bar-quick-actions">
            ${button("B", 'data-command="bold" title="Fett" aria-label="Fett"')}
            ${button("I", 'data-command="italic" title="Kursiv" aria-label="Kursiv"')}
            ${button("U", 'data-command="underline" title="Unterstrichen" aria-label="Unterstrichen"')}
            ${button("S", 'data-command="strikeThrough" title="Durchgestrichen" aria-label="Durchgestrichen"')}
            <span class="slim-bar-divider slim-notebook-divider" aria-hidden="true"></span>
            <div class="slim-tools-menu">
                ${button('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="10" cy="17" r="2"/></svg>', 'class="slim-tools-menu-toggle" aria-expanded="false" title="Weitere Formatwerkzeuge" aria-label="Weitere Formatwerkzeuge"')}
                <div class="slim-tools-menu-items" role="group" aria-label="Farbwerkzeuge" hidden>
                    ${button('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="10" cy="18" r="2"/></svg>', 'class="slim-panel-toggle slim-tool-icon" data-panel-target="regler" aria-expanded="false" title="Regler" aria-label="Regler"')}
                    ${button('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 19 6-14h2l6 14M7.5 13h9"/></svg>', 'class="slim-panel-toggle slim-text-color slim-tool-icon" data-panel-target="farben" aria-expanded="false" title="Textfarbe" aria-label="Textfarbe"')}
                    ${button('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H20v18H7.5A2.5 2.5 0 0 1 5 17.5zM5 4.5v13M8 6h8M8 10h8"/></svg>', 'class="slim-color-book-button slim-tool-icon" data-action="open-color-book" title="Farbenbuch" aria-label="Farbenbuch"')}
                </div>
            </div>
            ${button("Schriftarten", 'class="slim-panel-toggle" data-panel-target="fonts" aria-expanded="false"')}
        </div>
        <div class="slim-bar-panels" hidden>
            <section class="slim-panel" data-panel="regler" hidden>
                <div class="slim-panel-heading"><strong>Regler</strong><span class="slim-color-preview" aria-label="Farbvorschau"></span></div>
                <label class="slim-slider-row">Farbton <input class="slim-hue-slider" type="range" min="0" max="359" value="324"></label>
                <label class="slim-slider-row">Helligkeit <input class="slim-brightness-slider" type="range" min="0" max="100" value="50"></label>
                <label class="slim-slider-row">Schatten <input class="slim-shadow-slider" type="range" min="0" max="90" value="0"></label>
                <div class="slim-panel-footer">${button("Bestätigen", 'class="slim-confirm-color"')}</div>
            </section>
            <section class="slim-panel" data-panel="farben" hidden>
                <div class="slim-panel-heading"><strong>Farben</strong></div>
                <div class="slim-color-layout">
                    <label class="slim-color-picker-label">Farbe <input class="slim-color-picker" type="color" value="#fe019a" aria-label="Farbe auswählen"></label>
                    <div class="slim-hex-fields">
                        <label>HEX <input class="slim-hex-display" type="text" readonly aria-label="Aktueller HEX-Code"></label>
                        ${button("Kopieren", 'class="slim-copy-hex" aria-label="HEX-Code kopieren"')}
                        <label>Eigene Farbe <input class="slim-manual-hex" type="text" inputmode="text" maxlength="7" placeholder="#FF5733" aria-label="HEX-Code eingeben"></label>
                    </div>
                    <div class="slim-palette-group">
                        <span>Standardfarben</span><div class="slim-default-colors"></div>
                        <span>Zuletzt verwendet</span><div class="slim-recent-colors"></div>
                    </div>
                </div>
                <div class="slim-panel-footer">${button("Bestätigen", 'class="slim-confirm-color"')}</div>
            </section>
            <section class="slim-panel" data-panel="fonts" hidden>
                <div class="slim-panel-heading"><strong>Schriftarten</strong></div>
                <span class="slim-format-group-label">Textstil</span>
                <div class="slim-format-options">
                    ${button("Normal", 'class="slim-format-option" data-command="formatBlock" data-format-value="p"')}
                    ${button("Überschrift 1", 'class="slim-format-option" data-command="formatBlock" data-format-value="h2"')}
                    ${button("Überschrift 2", 'class="slim-format-option" data-command="formatBlock" data-format-value="h3"')}
                    ${button("Überschrift 3", 'class="slim-format-option" data-command="formatBlock" data-format-value="h4"')}
                    ${button("Zitat", 'class="slim-format-option" data-command="formatBlock" data-format-value="blockquote"')}
                </div>
                <span class="slim-format-group-label">Schriftart</span>
                <div class="slim-format-options">
                    ${["Arial", "Georgia", "Verdana", "Trebuchet MS", "Courier New", "Times New Roman", "Plus Jakarta Sans"]
                        .map(font => button(font, `class="slim-format-option" data-command="fontName" data-format-value="${font}"`))
                        .join("")}
                </div>
            </section>
        </div>`;
    document.body.appendChild(toolbar);

    const quickActions = toolbar.querySelector(".slim-bar-quick-actions");
    const extraButton = extraButtonId ? document.getElementById(extraButtonId) : null;
    const notebookDivider = toolbar.querySelector(".slim-notebook-divider");
    const toolsMenu = toolbar.querySelector(".slim-tools-menu");
    const toolsMenuToggle = toolbar.querySelector(".slim-tools-menu-toggle");
    const toolsMenuItems = toolbar.querySelector(".slim-tools-menu-items");
    const colorBookModal = document.getElementById("colorBookModal");
    const colorBookGrid = document.getElementById("colorBookGrid");
    const colorBookNameInput = document.getElementById("colorBookNameInput");
    const colorBookHexInput = document.getElementById("colorBookHexInput");
    const colorBookPicker = document.getElementById("colorBookPicker");
    const colorBookPageIndicator = document.getElementById("colorBookPageIndicator");
    const colorBookStatus = document.getElementById("colorBookStatus");
    let colorBookPageIndex = 0;
    let selectedColorSlot = null;
    let colorBookPages = readColorBook();
    let colorBookCloudUserId = null;
    let stopColorBookCloudSync = null;
    if (extraButton) {
        extraButton.classList.add("slim-bullet-button");
        extraButton.setAttribute("onmousedown", "event.preventDefault()");
        quickActions.insertBefore(extraButton, notebookDivider);
    } else {
        notebookDivider.hidden = true;
    }

    const panels = toolbar.querySelector(".slim-bar-panels");
    const hueSlider = toolbar.querySelector(".slim-hue-slider");
    const brightnessSlider = toolbar.querySelector(".slim-brightness-slider");
    const shadowSlider = toolbar.querySelector(".slim-shadow-slider");
    const colorPicker = toolbar.querySelector(".slim-color-picker");
    const hexDisplay = toolbar.querySelector(".slim-hex-display");
    const manualHex = toolbar.querySelector(".slim-manual-hex");
    const colorPreview = toolbar.querySelector(".slim-color-preview");
    let activeEditor = null;
    let savedRange = null;
    let contextMenuActive = false;
    let activeTypingColor = null;
    let stagedColor = DEFAULT_COLORS[0];
    let hsl = { hue: 324, saturation: 100, lightness: 50 };
    const viewport = window.visualViewport;
    let baselineHeight = Math.max(window.innerHeight, document.documentElement.clientHeight, viewport?.height || 0);

    function readRecentColors() {
        try {
            const colors = JSON.parse(localStorage.getItem(recentColorsKey) || "[]");
            return Array.isArray(colors) ? colors.filter(color => /^#[0-9A-F]{6}$/i.test(color)) : [];
        } catch (error) {
            console.warn("Konnte gespeicherte Farben nicht laden:", error);
            return [];
        }
    }

    function readColorBook() {
        try {
            const storedBook = JSON.parse(localStorage.getItem(colorBookKey) || "null");
            return normalizeColorBookPages(storedBook?.pages);
        } catch (error) {
            console.warn("Konnte das Farbenbuch nicht laden:", error);
            return [Array(12).fill(null)];
        }
    }

    function normalizeColorBookPages(pages) {
        if (!Array.isArray(pages) || !pages.length) return [Array(12).fill(null)];
        return pages.map(page => Array.from({ length: 12 }, (_, index) => {
            const color = page?.[index];
            if (!color || !/^#[0-9A-F]{6}$/i.test(color.hex) || typeof color.name !== "string") return null;
            return { name: color.name.slice(0, 40), hex: color.hex.toUpperCase() };
        }));
    }

    function cacheColorBook() {
        if (!colorBookKey) return;
        try {
            localStorage.setItem(colorBookKey, JSON.stringify({ pages: colorBookPages }));
        } catch (error) {
            console.warn("Lokaler Farbenbuch-Cache konnte nicht aktualisiert werden:", error);
        }
    }

    function hasSavedColors(pages) {
        return pages.some(page => page.some(Boolean));
    }

    async function saveColorBook() {
        if (!colorBookCloud || !colorBookCloudUserId) {
            try {
                localStorage.setItem(colorBookKey, JSON.stringify({ pages: colorBookPages }));
                colorBookStatus.textContent = colorBookCloud
                    ? "Lokal gespeichert. Melde dich an, um Farben geräteübergreifend zu synchronisieren."
                    : "Farbe gespeichert.";
                return true;
            } catch (error) {
                console.error("Farbenbuch konnte nicht lokal gespeichert werden:", error);
                colorBookStatus.textContent = "Das Farbenbuch konnte nicht gespeichert werden.";
                return false;
            }
        }

        try {
            const pages = colorBookPages.map(page => page.map(color => color ? { ...color } : null));
            const colorBookRef = colorBookCloud.doc(colorBookCloud.db, "users", colorBookCloudUserId, "settings", "colorBook");
            await colorBookCloud.setDoc(colorBookRef, { pages, updatedAt: colorBookCloud.serverTimestamp() });
            cacheColorBook();
            colorBookStatus.textContent = "In Firebase gespeichert.";
            return true;
        } catch (error) {
            console.error("Farbenbuch konnte nicht in Firebase gespeichert werden:", error);
            colorBookStatus.textContent = "Das Farbenbuch konnte nicht in Firebase gespeichert werden.";
            return false;
        }
    }

    function syncColorBookFromFirebase() {
        if (!colorBookCloud) return;
        colorBookCloud.onAuthStateChanged(colorBookCloud.auth, user => {
            if (stopColorBookCloudSync) stopColorBookCloudSync();
            stopColorBookCloudSync = null;
            colorBookCloudUserId = user?.uid || null;
            if (!user) return;

            const userId = user.uid;
            const colorBookRef = colorBookCloud.doc(colorBookCloud.db, "users", userId, "settings", "colorBook");
            stopColorBookCloudSync = colorBookCloud.onSnapshot(colorBookRef, snapshot => {
                if (colorBookCloudUserId !== userId) return;
                if (!snapshot.exists()) {
                    if (hasSavedColors(colorBookPages)) saveColorBook();
                    return;
                }

                const cloudBook = snapshot.data();
                colorBookPages = normalizeColorBookPages(cloudBook.pages);
                colorBookPageIndex = Math.min(colorBookPageIndex, colorBookPages.length - 1);
                cacheColorBook();
                renderColorBook();
                colorBookStatus.textContent = "Mit Firebase synchronisiert.";
            }, error => {
                console.error("Farbenbuch konnte nicht aus Firebase geladen werden:", error);
                colorBookStatus.textContent = "Das Farbenbuch konnte nicht mit Firebase synchronisiert werden.";
            });
        }, error => {
            console.error("Firebase-Anmeldestatus für das Farbenbuch konnte nicht geladen werden:", error);
            colorBookStatus.textContent = "Der Firebase-Anmeldestatus konnte nicht geladen werden.";
        });
    }

    function renderColorBook() {
        const page = colorBookPages[colorBookPageIndex];
        colorBookPageIndicator.textContent = `Seite ${colorBookPageIndex + 1} von ${colorBookPages.length}`;
        document.getElementById("previousColorBookPageBtn").disabled = colorBookPageIndex === 0;
        document.getElementById("nextColorBookPageBtn").disabled = colorBookPageIndex >= colorBookPages.length - 1;
        colorBookGrid.innerHTML = page.map((color, index) => `
            <div class="color-book-slot ${selectedColorSlot === index ? "is-selected" : ""}">
                <button type="button" class="color-book-swatch" data-slot-index="${index}" ${color ? `style="--saved-color:${color.hex};color:${hexToHsl(color.hex).lightness < 55 ? "#fff" : "#4A5D54"}" aria-label="${escapeHtml(color.name)}, ${color.hex}; als Textfarbe verwenden"` : `aria-label="Farbe ${index + 1} hinzufügen"`}>
                    ${color ? `<span>${escapeHtml(color.name)}</span><small>${color.hex}</small>` : `<span class="color-book-empty-slot">+<small>Farbe ${index + 1}</small></span>`}
                </button>
                ${color ? `<button type="button" class="color-book-edit-slot" data-edit-slot="${index}" aria-label="${escapeHtml(color.name)} bearbeiten" title="Bearbeiten">✎</button>` : ""}
            </div>`).join("");
    }

    function closeToolsMenu() {
        toolsMenuItems.hidden = true;
        toolsMenuToggle.setAttribute("aria-expanded", "false");
    }

    function openColorBook() {
        closeToolsMenu();
        setPanel("");
        renderColorBook();
        colorBookModal.classList.add("active");
        colorBookModal.setAttribute("aria-hidden", "false");
        colorBookModal.querySelector(".color-book-card").focus();
    }

    function closeColorBook() {
        colorBookModal.classList.remove("active");
        colorBookModal.setAttribute("aria-hidden", "true");
        if (activeEditor && savedRange) {
            activeEditor.focus();
            restoreSelection();
        }
    }

    function editColorSlot(index) {
        selectedColorSlot = index;
        const color = colorBookPages[colorBookPageIndex][index];
        colorBookNameInput.value = color?.name || "";
        colorBookHexInput.value = color?.hex || "";
        colorBookPicker.value = color?.hex || "#000000";
        document.getElementById("colorBookFormTitle").textContent = color ? "Farbe bearbeiten" : "Farbe hinzufügen";
        colorBookStatus.textContent = "";
        renderColorBook();
        if (!color) colorBookNameInput.focus();
    }

    function applyBookColor(color) {
        if (!activeEditor) {
            colorBookStatus.textContent = "Öffne zuerst ein Textfeld, um eine Textfarbe auszuwählen.";
            return;
        }
        stagedColor = color;
        activeTypingColor = color;
        setStagedColor(color);
        runCommand("foreColor", color);
        rememberColor(color);
        closeColorBook();
    }

    function renderColors() {
        toolbar.querySelector(".slim-default-colors").innerHTML = DEFAULT_COLORS.map(color =>
            `<button type="button" ${BUTTON_MOUSE_DOWN} class="slim-color-swatch" data-color="${color}" style="background:${color}" aria-label="Standardfarbe ${color}"></button>`
        ).join("");
        toolbar.querySelector(".slim-recent-colors").innerHTML = readRecentColors().map(color =>
            `<button type="button" ${BUTTON_MOUSE_DOWN} class="slim-color-swatch" data-color="${color}" style="background:${color}" aria-label="Zuletzt verwendete Farbe ${color}"></button>`
        ).join("");
    }

    function rememberColor(color) {
        if (!recentColorsKey) return;
        try {
            const normalized = color.toUpperCase();
            const colors = [normalized, ...readRecentColors().filter(item => item !== normalized)].slice(0, RECENT_COLORS_LIMIT);
            localStorage.setItem(recentColorsKey, JSON.stringify(colors));
            renderColors();
        } catch (error) {
            console.error("Farbe konnte nicht gespeichert werden:", error);
        }
    }

    function setPanel(panelName) {
        const isOpen = Boolean(panelName);
        if (isOpen) closeToolsMenu();
        panels.hidden = !isOpen;
        toolbar.dataset.panel = panelName || "";
        toolbar.querySelectorAll(".slim-panel").forEach(panel => {
            panel.hidden = panel.dataset.panel !== panelName;
        });
        toolbar.querySelectorAll(".slim-panel-toggle").forEach(toggle => {
            toggle.setAttribute("aria-expanded", String(toggle.dataset.panelTarget === panelName));
        });
    }

    function syncSliderGradients() {
        const effectiveLightness = hsl.lightness * (1 - Number(shadowSlider.value) / 100);
        hueSlider.style.background = `linear-gradient(to right, ${[0, 60, 120, 180, 240, 300, 359].map(value =>
            `hsl(${value}, 100%, ${effectiveLightness}%)`).join(", ")})`;
        brightnessSlider.style.background = `linear-gradient(to right, hsl(${hsl.hue}, 100%, 0%), hsl(${hsl.hue}, 100%, ${50 * (1 - Number(shadowSlider.value) / 100)}%), hsl(${hsl.hue}, 100%, ${100 * (1 - Number(shadowSlider.value) / 100)}%))`;
        shadowSlider.style.background = `linear-gradient(to right, hsl(${hsl.hue}, 100%, ${hsl.lightness}%), hsl(${hsl.hue}, 100%, ${hsl.lightness * 0.55}%), #000000)`;
    }

    function setStagedColor(color, clearManualInput = true) {
        if (!/^#[0-9A-F]{6}$/i.test(color)) return false;
        stagedColor = color.toUpperCase();
        toolbar.querySelector(".slim-text-color").style.borderBottom = `3px solid ${stagedColor}`;
        hsl = hexToHsl(stagedColor);
        hueSlider.value = String(hsl.hue);
        brightnessSlider.value = String(hsl.lightness);
        shadowSlider.value = "0";
        colorPicker.value = stagedColor;
        hexDisplay.value = stagedColor;
        colorPreview.style.backgroundColor = stagedColor;
        if (clearManualInput) {
            manualHex.value = "";
            manualHex.removeAttribute("aria-invalid");
        }
        toolbar.querySelectorAll(".slim-confirm-color").forEach(button => { button.disabled = false; });
        renderColors();
        syncSliderGradients();
        return true;
    }

    function updateFromSliders() {
        hsl.hue = Number(hueSlider.value);
        hsl.lightness = Number(brightnessSlider.value);
        stagedColor = hslToHex(hsl.hue, 100, hsl.lightness * (1 - Number(shadowSlider.value) / 100)).toUpperCase();
        toolbar.querySelector(".slim-text-color").style.borderBottom = `3px solid ${stagedColor}`;
        colorPicker.value = stagedColor;
        hexDisplay.value = stagedColor;
        colorPreview.style.backgroundColor = stagedColor;
        syncSliderGradients();
    }

    function captureSelection() {
        if (!activeEditor) return;
        const selection = window.getSelection();
        if (selection?.rangeCount && activeEditor.contains(selection.anchorNode)) {
            savedRange = selection.getRangeAt(0).cloneRange();
        }
    }

    function restoreSelection() {
        if (!activeEditor || !savedRange) return;
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(savedRange);
    }

    function runCommand(command, value = null) {
        if (!activeEditor) return;
        restoreSelection();
        activeEditor.focus();
        document.execCommand("styleWithCSS", false, true);
        document.execCommand(command, false, value);
        activeEditor.dispatchEvent(new Event("input", { bubbles: true }));
        captureSelection();
    }

    function applyColor() {
        if (!activeEditor) return;
        activeTypingColor = stagedColor;
        runCommand("foreColor", stagedColor);
        rememberColor(stagedColor);
        setPanel("");
    }

    function keyboardIsOpen() {
        const currentHeights = [window.innerHeight, document.documentElement.clientHeight, viewport?.height]
            .filter(height => typeof height === "number" && height > 0);
        return currentHeights.some(height => baselineHeight - height >= KEYBOARD_HEIGHT_THRESHOLD);
    }

    function syncToolbarVisibility() {
        const keyboardOpen = Boolean(activeEditor && !contextMenuActive && keyboardIsOpen());
        toolbar.hidden = !keyboardOpen;
        toolbar.setAttribute("aria-hidden", String(!keyboardOpen));
        if (keyboardOpen && viewport) {
            const keyboardInset = Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height);
            toolbar.style.bottom = `calc(${keyboardInset}px + env(safe-area-inset-bottom) + 8px)`;
        } else if (!keyboardOpen) {
            toolbar.style.removeProperty("bottom");
            setPanel("");
            closeToolsMenu();
            if (!activeEditor) {
                baselineHeight = Math.max(window.innerHeight, document.documentElement.clientHeight, viewport?.height || 0);
            }
        }
    }

    function focusEditor(editor) {
        if (activeEditor !== editor) {
            activeEditor = editor;
            toolbar.dataset.toolbarFor = editor.id;
            savedRange = null;
            setStagedColor(stagedColor);
        }
        if (extraButton) {
            const isNotebook = editor.dataset.editorType === "notebook";
            extraButton.hidden = !isNotebook;
            notebookDivider.hidden = !isNotebook;
        }
        captureSelection();
        syncToolbarVisibility();
    }

    document.addEventListener("focusin", event => {
        const editor = event.target.closest?.('.rich-editor[contenteditable="true"]');
        if (editor) focusEditor(editor);
    });

    document.addEventListener("focusout", event => {
        if (colorBookModal?.contains(event.relatedTarget)) return;
        if (event.target !== activeEditor || toolbar.contains(event.relatedTarget)) return;
        window.setTimeout(() => {
            if (document.activeElement === activeEditor || toolbar.contains(document.activeElement) || colorBookModal?.contains(document.activeElement)) return;
            activeEditor = null;
            savedRange = null;
            syncToolbarVisibility();
        }, 0);
    });

    document.addEventListener("selectionchange", () => {
        captureSelection();
        window.requestAnimationFrame(syncToolbarVisibility);
    });
    document.addEventListener("beforeinput", event => {
        if (event.target !== activeEditor || !activeTypingColor || (event.inputType || "").startsWith("delete")) return;
        document.execCommand("styleWithCSS", false, true);
        document.execCommand("foreColor", false, activeTypingColor);
    });
    document.addEventListener("contextmenu", event => {
        if (!activeEditor || !activeEditor.contains(event.target)) return;
        contextMenuActive = true;
        syncToolbarVisibility();
    });
    document.addEventListener("pointerdown", event => {
        if (contextMenuActive) {
            contextMenuActive = false;
            syncToolbarVisibility();
        }
        if (!toolsMenu.contains(event.target)) closeToolsMenu();
    });
    toolbar.addEventListener("pointerdown", captureSelection);
    toolbar.addEventListener("click", async event => {
        if (event.target.closest(".slim-tools-menu-toggle")) {
            const isOpen = !toolsMenuItems.hidden;
            toolsMenuItems.hidden = isOpen;
            toolsMenuToggle.setAttribute("aria-expanded", String(!isOpen));
            setPanel("");
            return;
        }

        if (event.target.closest('[data-action="open-color-book"]')) {
            openColorBook();
            return;
        }

        const toggle = event.target.closest(".slim-panel-toggle");
        if (toggle) {
            const target = toggle.dataset.panelTarget;
            setPanel(toolbar.dataset.panel === target ? "" : target);
            if (target === "farben") setStagedColor(stagedColor);
            renderColors();
            return;
        }

        const swatch = event.target.closest(".slim-color-swatch");
        if (swatch) {
            setStagedColor(swatch.dataset.color);
            return;
        }

        if (event.target.closest(".slim-format-option")) {
            runCommand(event.target.closest(".slim-format-option").dataset.command, event.target.closest(".slim-format-option").dataset.formatValue);
            return;
        }

        if (event.target.closest(".slim-confirm-color")) {
            applyColor();
            return;
        }

        if (event.target.closest(".slim-copy-hex")) {
            try {
                if (navigator.clipboard && window.isSecureContext) {
                    await navigator.clipboard.writeText(hexDisplay.value);
                } else {
                    hexDisplay.select();
                    if (!document.execCommand("copy")) throw new Error("Kopieren wurde vom Browser abgelehnt.");
                }
                event.target.closest(".slim-copy-hex").textContent = "Kopiert";
                window.setTimeout(() => {
                    const copyButton = toolbar.querySelector(".slim-copy-hex");
                    if (copyButton) copyButton.textContent = "Kopieren";
                }, 1200);
            } catch (error) {
                console.error("HEX-Farbcode konnte nicht kopiert werden:", error);
                alert("Der HEX-Farbcode konnte nicht kopiert werden.");
            }
            return;
        }

        const commandButton = event.target.closest("[data-command]");
        if (commandButton) runCommand(commandButton.dataset.command, commandButton.dataset.formatValue || null);
    });

    toolbar.addEventListener("input", event => {
        if (event.target.matches(".slim-hue-slider, .slim-brightness-slider, .slim-shadow-slider")) {
            updateFromSliders();
            return;
        }
        if (event.target === colorPicker) {
            setStagedColor(colorPicker.value);
            return;
        }
        if (event.target === manualHex) {
            const value = manualHex.value.trim();
            const validColor = /^#[0-9A-F]{6}$/i.test(value);
            manualHex.toggleAttribute("aria-invalid", value.length > 0 && !validColor);
            toolbar.querySelectorAll(".slim-confirm-color").forEach(button => { button.disabled = value.length > 0 && !validColor; });
            if (validColor) setStagedColor(value, false);
        }
    });

    document.getElementById("closeColorBookBtn").addEventListener("click", closeColorBook);
    colorBookModal.addEventListener("click", event => {
        if (event.target === colorBookModal) closeColorBook();
        const swatch = event.target.closest(".color-book-swatch");
        if (swatch) {
            const index = Number(swatch.dataset.slotIndex);
            const color = colorBookPages[colorBookPageIndex][index];
            if (color) applyBookColor(color.hex);
            else editColorSlot(index);
            return;
        }
        const editButton = event.target.closest("[data-edit-slot]");
        if (editButton) editColorSlot(Number(editButton.dataset.editSlot));
    });
    document.getElementById("colorBookForm").addEventListener("submit", async event => {
        event.preventDefault();
        const hex = colorBookHexInput.value.trim();
        if (!/^#[0-9A-F]{6}$/i.test(hex)) {
            colorBookStatus.textContent = "Bitte gib einen gültigen HEX-Code im Format #000000 ein.";
            colorBookHexInput.setAttribute("aria-invalid", "true");
            return;
        }
        if (selectedColorSlot === null) {
            colorBookStatus.textContent = "Wähle zuerst einen freien oder vorhandenen Farbplatz.";
            return;
        }
        const page = colorBookPages[colorBookPageIndex];
        const previousColor = page[selectedColorSlot];
        page[selectedColorSlot] = { name: colorBookNameInput.value.trim() || hex.toUpperCase(), hex: hex.toUpperCase() };
        if (!await saveColorBook()) {
            page[selectedColorSlot] = previousColor;
            return;
        }
        colorBookHexInput.removeAttribute("aria-invalid");
        renderColorBook();
    });
    document.getElementById("cancelColorBookEditBtn").addEventListener("click", () => {
        selectedColorSlot = null;
        colorBookNameInput.value = "";
        colorBookHexInput.value = "";
        colorBookHexInput.removeAttribute("aria-invalid");
        document.getElementById("colorBookFormTitle").textContent = "Farbe hinzufügen";
        colorBookStatus.textContent = "";
        renderColorBook();
    });
    document.getElementById("colorBookHexInput").addEventListener("input", event => {
        const value = event.target.value.trim();
        if (/^#[0-9A-F]{6}$/i.test(value)) colorBookPicker.value = value;
        event.target.removeAttribute("aria-invalid");
    });
    document.getElementById("colorBookPicker").addEventListener("input", event => {
        colorBookHexInput.value = event.target.value.toUpperCase();
        colorBookHexInput.removeAttribute("aria-invalid");
    });
    document.getElementById("previousColorBookPageBtn").addEventListener("click", () => {
        if (colorBookPageIndex === 0) return;
        colorBookPageIndex -= 1;
        selectedColorSlot = null;
        renderColorBook();
    });
    document.getElementById("nextColorBookPageBtn").addEventListener("click", () => {
        if (colorBookPageIndex >= colorBookPages.length - 1) return;
        colorBookPageIndex += 1;
        selectedColorSlot = null;
        renderColorBook();
    });
    document.getElementById("addColorBookPageBtn").addEventListener("click", async () => {
        colorBookPages.push(Array(12).fill(null));
        if (!await saveColorBook()) {
            colorBookPages.pop();
            return;
        }
        colorBookPageIndex = colorBookPages.length - 1;
        selectedColorSlot = 0;
        renderColorBook();
        editColorSlot(0);
    });

    window.addEventListener("resize", syncToolbarVisibility);
    viewport?.addEventListener("resize", syncToolbarVisibility);
    viewport?.addEventListener("scroll", syncToolbarVisibility);
    document.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;
        if (colorBookModal.classList.contains("active")) closeColorBook();
        else if (!toolbar.hidden) {
            setPanel("");
            closeToolsMenu();
        }
    });

    renderColors();
    setStagedColor(stagedColor);
    syncColorBookFromFirebase();
}
