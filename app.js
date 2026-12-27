/**
 * ham-z-astra — Ana Uygulama Akışı
 *
 * Durum makinesi:
 *   WAITING_FOR_ISSUE -> PENDING_CONFIRMATION -> ISSUE_CONFIRMED | ESCALATE_TO_HUMAN
 *
 * Yalnızca istemci tarafında çalışır; dış ağ çağrısı, cihaz flashlama veya
 * kilit sıfırlama/bypass kodu içermez.
 */
(function () {
  "use strict";

  const Sec = window.HzaSecurity;
  const Guides = window.HzaGuides;

  const STORAGE_KEYS = {
    current: "ham_z_astra_current_v2",
    history: "ham_z_astra_history_v2",
    audit: "ham_z_astra_audit_v2",
    customGuides: "ham_z_astra_custom_guides_v2"
  };

  const MAX_HISTORY = 5;
  const MAX_AUDIT = 25;
  const MAX_CUSTOM_GUIDES = 30;

  const state = {
    pipelineState: "WAITING_FOR_ISSUE",
    activeFilter: "all",
    activeTab: "guides",
    pendingDraft: null,
    currentRecord: null,
    history: [],
    auditLog: [],
    customGuides: [],
    toastTimer: null
  };

  const els = {};

  function bindElements() {
    const ids = [
      "pipelineBadge",
      "pipelineBadgeText",
      "flowStepper",
      "deviceForm",
      "brand",
      "model",
      "osVersion",
      "releaseNote",
      "issue",
      "symptom",
      "symptomCount",
      "issueCategoryDesc",
      "brandSuggestions",
      "validationAlert",
      "validationAlertText",
      "redactionNotice",
      "redactionNoticeText",
      "scopeNotice",
      "scopeNoticeText",
      "resetFormBtn",
      "newIssueBtn",
      "reviewIssueBtn",
      "rollbackBtn",
      "resultSubheading",
      "waitingState",
      "confirmedState",
      "escalationBanner",
      "savedProfilesWaiting",
      "savedProfilesListWaiting",
      "confirmedIssueId",
      "confirmedAttempt",
      "confirmedDevice",
      "confirmedOs",
      "confirmedReleaseNote",
      "confirmedCategory",
      "confirmedSymptom",
      "tabGuides",
      "tabJson",
      "tabAudit",
      "panelGuides",
      "panelJson",
      "panelAudit",
      "guideList",
      "guideCountLabel",
      "copyJsonBtn",
      "downloadJsonBtn",
      "jsonOutput",
      "auditList",
      "customGuideForm",
      "guideTitle",
      "guideUrl",
      "guideBrand",
      "guideCategory",
      "guideSummary",
      "customGuideError",
      "customGuideErrorText",
      "customGuideList",
      "customGuideEmpty",
      "customRegistryCount",
      "confirmDialog",
      "confirmDialogForm",
      "previewDevice",
      "previewOs",
      "previewReleaseNote",
      "previewCategory",
      "previewSymptom",
      "previewRedactionAlert",
      "previewRedactionText",
      "previewGuideCount",
      "consentCheckbox",
      "cancelConfirmBtn",
      "finalizeConfirmBtn",
      "toast"
    ];

    for (const id of ids) {
      els[id] = document.getElementById(id);
    }
  }

  function safeReadStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function safeWriteStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      showToast("Tarayıcı deposuna yazılamadı. Değişiklik yalnızca bu oturumda tutuluyor.");
      return false;
    }
  }

  function safeRemoveStorage(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Depolama erişimi kısıtlıysa sessiz geç.
    }
  }

  function showToast(message) {
    clearTimeout(state.toastTimer);
    els.toast.textContent = message;
    els.toast.classList.add("is-visible");
    state.toastTimer = setTimeout(() => {
      els.toast.classList.remove("is-visible");
    }, 2800);
  }

  function formatLocalTime(iso) {
    try {
      return new Intl.DateTimeFormat("tr-TR", {
        dateStyle: "short",
        timeStyle: "medium"
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  function populateStaticOptions() {
    const brandFrag = document.createDocumentFragment();
    for (const b of Guides.COMMON_BRANDS) {
      const opt = document.createElement("option");
      opt.value = b;
      brandFrag.appendChild(opt);
    }
    els.brandSuggestions.appendChild(brandFrag);

    const issueFrag = document.createDocumentFragment();
    const customCatFrag = document.createDocumentFragment();
    for (const cat of Guides.ISSUE_CATEGORIES) {
      const opt1 = document.createElement("option");
      opt1.value = cat.id;
      opt1.textContent = cat.label;
      issueFrag.appendChild(opt1);

      const opt2 = document.createElement("option");
      opt2.value = cat.id;
      opt2.textContent = cat.shortLabel;
      customCatFrag.appendChild(opt2);
    }
    els.issue.appendChild(issueFrag);
    els.guideCategory.appendChild(customCatFrag);
  }

  function loadPersistedState() {
    const custom = safeReadStorage(STORAGE_KEYS.customGuides, []);
    state.customGuides = Array.isArray(custom)
      ? custom.filter((g) => g && Sec.validateSafeUrl(g.url))
      : [];

    const history = safeReadStorage(STORAGE_KEYS.history, []);
    state.history = Array.isArray(history) ? history.slice(0, MAX_HISTORY) : [];

    const audit = safeReadStorage(STORAGE_KEYS.audit, []);
    state.auditLog = Array.isArray(audit) ? audit.slice(0, MAX_AUDIT) : [];

    const current = safeReadStorage(STORAGE_KEYS.current, null);
    if (current && current.issue_id && current.device) {
      state.currentRecord = current;
      state.pipelineState = current.status === "ESCALATE_TO_HUMAN"
        ? "ESCALATE_TO_HUMAN"
        : "ISSUE_CONFIRMED";
      fillFormFromRecord(current);
    }
  }

  function fillFormFromRecord(record) {
    els.brand.value = record.device.brand || "";
    els.model.value = record.device.model || "";
    els.osVersion.value = record.device.os_version === "Belirtilmedi" ? "" : (record.device.os_version || "");
    els.releaseNote.value = record.device.release_note === "Belirtilmedi" ? "" : (record.device.release_note || "");
    els.issue.value = record.issue?.category || "";
    els.symptom.value = record.issue?.summary_redacted || "";
    updateCategoryDescription();
    updateLiveAnalysis();
  }

  function updatePipelineUI() {
    const status = state.pipelineState;
    els.pipelineBadge.dataset.state = status;
    els.pipelineBadgeText.textContent = status;

    const steps = els.flowStepper.querySelectorAll(".flow-step");
    let activeStep = 1;

    const hasDevice = els.brand.value.trim().length >= 2 && els.model.value.trim().length >= 2;
    const hasIssue = Boolean(els.issue.value) && els.symptom.value.trim().length >= 10;

    if (status === "ISSUE_CONFIRMED" || status === "ESCALATE_TO_HUMAN") {
      activeStep = 4;
    } else if (status === "PENDING_CONFIRMATION") {
      activeStep = 3;
    } else if (hasDevice && hasIssue) {
      activeStep = 3;
    } else if (hasDevice) {
      activeStep = 2;
    }

    steps.forEach((li) => {
      const n = Number(li.dataset.step);
      li.classList.remove("is-active", "is-done");
      if (status === "ISSUE_CONFIRMED" || status === "ESCALATE_TO_HUMAN") {
        li.classList.add(n === 4 ? "is-active" : "is-done");
      } else if (n < activeStep) {
        li.classList.add("is-done");
      } else if (n === activeStep) {
        li.classList.add("is-active");
      }
    });
  }

  function updateCategoryDescription() {
    const selected = Guides.ISSUE_CATEGORIES.find((c) => c.id === els.issue.value);
    els.issueCategoryDesc.textContent = selected
      ? selected.description
      : "Seçilen kategoriye göre resmi ve kayıtlı destek bağlantıları eşleştirilir.";
  }

  function clearFieldErrors() {
    [els.brand, els.model, els.osVersion, els.releaseNote, els.issue, els.symptom].forEach((el) => {
      el.removeAttribute("aria-invalid");
    });
    els.validationAlert.hidden = true;
    els.validationAlertText.textContent = "";
  }

  function updateLiveAnalysis() {
    const len = els.symptom.value.length;
    els.symptomCount.textContent = `${len} / ${Sec.MAX_FIELD_LEN.symptom}`;

    const combinedText = `${els.releaseNote.value}\n${els.symptom.value}`;
    const redaction = Sec.redactSensitiveText(combinedText);

    if (redaction.count > 0) {
      els.redactionNotice.hidden = false;
      els.redactionNoticeText.textContent =
        `Hassas veri algılandı (${redaction.kinds.join(", ")}). Onay sırasında ${redaction.count} ifade otomatik maskelenecektir.`;
    } else {
      els.redactionNotice.hidden = true;
      els.redactionNoticeText.textContent = "";
    }

    if (Sec.mentionsOutOfScopeAction(combinedText)) {
      els.scopeNotice.hidden = false;
      els.scopeNoticeText.textContent =
        "Not: Yazılım yükleme (flash), bootloader müdahalesi veya kilit kırma/bypass yapılmaz. Yalnızca resmi hesap kurtarma ve üretici destek kaynakları listelenir.";
    } else {
      els.scopeNotice.hidden = true;
      els.scopeNoticeText.textContent = "";
    }

    if (state.pipelineState === "WAITING_FOR_ISSUE") {
      updatePipelineUI();
    }
  }

  function getFormDraft() {
    return {
      brand: els.brand.value,
      model: els.model.value,
      osVersion: els.osVersion.value,
      releaseNote: els.releaseNote.value,
      issue: els.issue.value,
      symptom: els.symptom.value
    };
  }

  function handleReviewSubmit(event) {
    event.preventDefault();
    clearFieldErrors();

    const check = Sec.validateIssueInput(getFormDraft());
    if (!check.valid) {
      state.pipelineState = state.currentRecord ? state.currentRecord.status : "WAITING_FOR_ISSUE";
      updatePipelineUI();
      els.validationAlert.hidden = false;
      els.validationAlertText.textContent = check.question;
      const target = document.getElementById(check.fieldId);
      if (target) {
        target.setAttribute("aria-invalid", "true");
        target.focus();
      }
      return;
    }

    const normalized = check.normalized;
    const redaction = Sec.redactSensitiveText(normalized.symptom);
    const noteRedaction = Sec.redactSensitiveText(normalized.releaseNote);
    const outOfScopeFlag = Sec.mentionsOutOfScopeAction(`${normalized.releaseNote} ${normalized.symptom}`);
    const matched = Guides.matchGuides({
      issue: normalized.issue,
      brand: normalized.brand,
      customGuides: state.customGuides,
      filter: "all"
    });

    const totalCount = redaction.count + noteRedaction.count;
    const combinedKinds = Array.from(new Set([...redaction.kinds, ...noteRedaction.kinds]));

    state.pendingDraft = {
      normalized: {
        ...normalized,
        releaseNote: noteRedaction.text
      },
      redaction: {
        text: redaction.text,
        count: totalCount,
        kinds: combinedKinds
      },
      outOfScopeFlag,
      matchedCount: matched.length
    };

    // Önizleme modalını doldur
    const issueLabel = Guides.ISSUE_LABEL_MAP[normalized.issue] || normalized.issue;
    els.previewDevice.textContent = `${normalized.brand} ${normalized.model}`;
    els.previewOs.textContent = normalized.osVersion;
    els.previewReleaseNote.textContent = noteRedaction.text;
    els.previewCategory.textContent = issueLabel;
    els.previewSymptom.textContent = redaction.text;
    els.previewGuideCount.textContent = String(matched.length);

    if (totalCount > 0) {
      els.previewRedactionAlert.hidden = false;
      els.previewRedactionText.textContent =
        `${totalCount} hassas veri maskelendi (${combinedKinds.join(", ")}). Kayıt ve JSON çıktısına yalnızca maskelenmiş sürüm yazılır.`;
    } else {
      els.previewRedactionAlert.hidden = true;
      els.previewRedactionText.textContent = "";
    }

    els.consentCheckbox.checked = false;
    els.finalizeConfirmBtn.disabled = true;

    state.pipelineState = "PENDING_CONFIRMATION";
    updatePipelineUI();

    if (typeof els.confirmDialog.showModal === "function") {
      els.confirmDialog.showModal();
    } else {
      els.confirmDialog.setAttribute("open", "");
    }
    els.consentCheckbox.focus();
  }

  function closeConfirmDialog(revertState) {
    if (typeof els.confirmDialog.close === "function" && els.confirmDialog.open) {
      els.confirmDialog.close();
    } else {
      els.confirmDialog.removeAttribute("open");
    }

    if (revertState) {
      state.pendingDraft = null;
      state.pipelineState = state.currentRecord ? state.currentRecord.status : "WAITING_FOR_ISSUE";
      updatePipelineUI();
    }
  }

  function appendAuditEntry(action, record, detail) {
    const entry = {
      time: new Date().toISOString(),
      issue_id: record ? record.issue_id : "—",
      attempt: record ? record.attempt : 0,
      status: record ? record.status : state.pipelineState,
      action,
      detail
    };
    state.auditLog = [entry, ...state.auditLog].slice(0, MAX_AUDIT);
    safeWriteStorage(STORAGE_KEYS.audit, state.auditLog);
  }

  function upsertHistory(record) {
    const summaryItem = {
      issue_id: record.issue_id,
      brand: record.device.brand,
      model: record.device.model,
      os_version: record.device.os_version,
      release_note: record.device.release_note,
      category: record.issue.category,
      summary_redacted: record.issue.summary_redacted,
      confirmed_at: record.confirmed_at
    };

    state.history = [
      summaryItem,
      ...state.history.filter((h) => h.issue_id !== record.issue_id)
    ].slice(0, MAX_HISTORY);

    safeWriteStorage(STORAGE_KEYS.history, state.history);
  }

  function handleFinalizeConfirm(event) {
    event.preventDefault();
    if (!state.pendingDraft || !els.consentCheckbox.checked) {
      return;
    }

    const { normalized, redaction, outOfScopeFlag, matchedCount } = state.pendingDraft;
    const isSameIssue = Boolean(state.currentRecord);
    const issueId = isSameIssue ? state.currentRecord.issue_id : Sec.generateIssueId();
    const attempt = isSameIssue ? state.currentRecord.attempt + 1 : 1;
    const issueLabel = Guides.ISSUE_LABEL_MAP[normalized.issue] || normalized.issue;

    const record = Sec.buildHandoffRecord({
      issueId,
      attempt,
      normalized,
      issueLabel,
      redaction,
      matchedGuideCount: matchedCount,
      outOfScopeFlag
    });

    state.currentRecord = record;
    state.pendingDraft = null;
    state.pipelineState = record.status;
    state.activeFilter = "all";

    safeWriteStorage(STORAGE_KEYS.current, record);
    upsertHistory(record);
    appendAuditEntry(
      isSameIssue ? "Kayıt güncellendi ve yeniden onaylandı" : "Sorun onaylandı ve kayıt oluşturuldu",
      record,
      `${record.device.brand} ${record.device.model} — ${matchedCount} yardım bağlantısı eşleşti, ${redaction.count} hassas alan maskelendi.`
    );

    closeConfirmDialog(false);
    renderResultArea();
    updatePipelineUI();
    setActiveTab("guides");
    showToast(
      record.status === "ESCALATE_TO_HUMAN"
        ? "Deneme sınırı aşıldı — resmi yetkili servis desteği öneriliyor."
        : "Sorun onaylandı ve resmi destek bağlantıları listelendi."
    );
  }

  function createGuideListItem(item, options = {}) {
    const { showDelete = false, onDelete = null } = options;
    const safeHref = Sec.validateSafeUrl(item.url);
    if (!safeHref) return null;

    const li = document.createElement("li");
    li.className = "guide-item" + (item.isBrandMatch ? " is-brand-match" : "");

    const body = document.createElement("div");
    body.className = "guide-body";

    const titleRow = document.createElement("div");
    titleRow.className = "guide-title-row";

    const link = document.createElement("a");
    link.className = "guide-link";
    link.href = safeHref;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = item.title;
    titleRow.appendChild(link);

    const sourceTag = document.createElement("span");
    sourceTag.className = item.source === "official" ? "tag tag-official" : "tag tag-custom";
    sourceTag.textContent = item.source === "official" ? "Resmi" : "Kayıtlı";
    titleRow.appendChild(sourceTag);

    if (item.isBrandMatch) {
      const matchTag = document.createElement("span");
      matchTag.className = "tag tag-match";
      matchTag.textContent = "Marka Eşleşmesi";
      titleRow.appendChild(matchTag);
    }

    const desc = document.createElement("p");
    desc.className = "guide-desc";
    desc.textContent = item.summary || "Doğrulanmış HTTPS destek bağlantısı.";

    const meta = document.createElement("div");
    meta.className = "guide-meta";
    const host = document.createElement("span");
    host.textContent = Sec.extractHostname(safeHref);
    const provider = document.createElement("span");
    provider.textContent = item.provider || "Yardım Kaynağı";
    meta.append(host, document.createTextNode("•"), provider);

    body.append(titleRow, desc, meta);

    const action = document.createElement("div");
    action.className = "guide-action";

    const openBtn = document.createElement("a");
    openBtn.className = "btn btn-secondary btn-sm";
    openBtn.href = safeHref;
    openBtn.target = "_blank";
    openBtn.rel = "noopener noreferrer";
    openBtn.textContent = "Aç";
    action.appendChild(openBtn);

    if (showDelete && typeof onDelete === "function") {
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger-ghost btn-sm";
      delBtn.textContent = "Sil";
      delBtn.addEventListener("click", onDelete);
      action.appendChild(delBtn);
    }

    li.append(body, action);
    return li;
  }

  function renderMatchedGuides() {
    if (!state.currentRecord) return;
    const record = state.currentRecord;

    const matched = Guides.matchGuides({
      issue: record.issue.category,
      brand: record.device.brand,
      customGuides: state.customGuides,
      filter: state.activeFilter
    });

    document.querySelectorAll(".chip[data-filter]").forEach((chip) => {
      chip.classList.toggle("is-active", chip.dataset.filter === state.activeFilter);
    });

    els.guideList.textContent = "";
    els.guideCountLabel.textContent = `${matched.length} bağlantı`;

    if (matched.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-note";
      empty.textContent = "Bu filtreye uygun bağlantı bulunamadı. 'Tümü' filtresini seçebilir veya aşağıdan özel HTTPS bağlantı ekleyebilirsiniz.";
      els.guideList.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    for (const item of matched) {
      const li = createGuideListItem(item);
      if (li) frag.appendChild(li);
    }
    els.guideList.appendChild(frag);
  }

  function renderAuditLog() {
    els.auditList.textContent = "";
    if (state.auditLog.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-note";
      empty.textContent = "Henüz denetim izi kaydı yok.";
      els.auditList.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    for (const entry of state.auditLog) {
      const li = document.createElement("li");
      li.className = "audit-item";

      const head = document.createElement("div");
      head.className = "audit-head";

      const action = document.createElement("span");
      action.className = "audit-action";
      action.textContent = `${entry.action} (${entry.issue_id} · #${entry.attempt})`;

      const time = document.createElement("span");
      time.className = "audit-time";
      time.textContent = formatLocalTime(entry.time);

      const detail = document.createElement("p");
      detail.className = "audit-detail";
      detail.textContent = entry.detail;

      head.append(action, time);
      li.append(head, detail);
      frag.appendChild(li);
    }
    els.auditList.appendChild(frag);
  }

  function renderSavedProfiles() {
    els.savedProfilesListWaiting.textContent = "";
    if (state.history.length === 0) {
      els.savedProfilesWaiting.hidden = true;
      return;
    }

    els.savedProfilesWaiting.hidden = false;
    const frag = document.createDocumentFragment();

    for (const item of state.history) {
      const li = document.createElement("li");
      li.className = "profile-item";

      const info = document.createElement("div");
      info.className = "profile-item-info";

      const title = document.createElement("div");
      title.className = "profile-item-title";
      title.textContent = `${item.brand} ${item.model}`;

      const meta = document.createElement("div");
      meta.className = "profile-item-meta";
      meta.textContent = `${item.issue_id} · ${item.os_version}`;

      info.append(title, meta);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-secondary btn-sm";
      btn.textContent = "Forma Yükle";
      btn.addEventListener("click", () => {
        els.brand.value = item.brand || "";
        els.model.value = item.model || "";
        els.osVersion.value = item.os_version === "Belirtilmedi" ? "" : (item.os_version || "");
        els.releaseNote.value = item.release_note === "Belirtilmedi" ? "" : (item.release_note || "");
        els.issue.value = item.category || "";
        els.symptom.value = item.summary_redacted || "";
        updateCategoryDescription();
        updateLiveAnalysis();
        clearFieldErrors();
        showToast("Cihaz bilgisi forma yüklendi. Onaylamak için 'Sorunu Onayla'ya tıklayın.");
      });

      li.append(info, btn);
      frag.appendChild(li);
    }
    els.savedProfilesListWaiting.appendChild(frag);
  }

  function renderResultArea() {
    const record = state.currentRecord;
    renderSavedProfiles();

    if (!record) {
      els.waitingState.hidden = false;
      els.confirmedState.hidden = true;
      els.rollbackBtn.hidden = true;
      els.newIssueBtn.hidden = true;
      els.resultSubheading.textContent = "Onay bekleniyor — önce cihaz ve sorun bilgisini tamamlayın.";
      return;
    }

    els.waitingState.hidden = true;
    els.confirmedState.hidden = false;
    els.rollbackBtn.hidden = false;
    els.newIssueBtn.hidden = false;

    const isEscalated = record.status === "ESCALATE_TO_HUMAN";
    els.escalationBanner.hidden = !isEscalated;
    els.resultSubheading.textContent = isEscalated
      ? "Deneme sınırı aşıldı — resmi yetkili servis desteği önerilir."
      : `Onaylandı (${formatLocalTime(record.confirmed_at)})`;

    els.confirmedIssueId.textContent = record.issue_id;
    els.confirmedAttempt.textContent = `Deneme ${record.attempt} / ${Sec.MAX_RETRIES}`;
    els.confirmedDevice.textContent = `${record.device.brand} ${record.device.model}`;
    els.confirmedOs.textContent = record.device.os_version;
    els.confirmedReleaseNote.textContent = record.device.release_note;
    els.confirmedCategory.textContent = record.issue.label;
    els.confirmedSymptom.textContent = record.issue.summary_redacted;

    els.jsonOutput.textContent = JSON.stringify(record, null, 2);

    renderMatchedGuides();
    renderAuditLog();
  }

  function renderCustomRegistry() {
    els.customGuideList.textContent = "";
    els.customRegistryCount.textContent = `${state.customGuides.length} kayıt`;

    if (state.customGuides.length === 0) {
      els.customGuideEmpty.hidden = false;
      return;
    }

    els.customGuideEmpty.hidden = true;
    const frag = document.createDocumentFragment();

    for (const g of state.customGuides) {
      const catObj = Guides.ISSUE_CATEGORIES.find((c) => c.id === g.category);
      const item = {
        id: g.id,
        title: g.title,
        url: g.url,
        provider: catObj ? catObj.shortLabel : "Tüm Kategoriler",
        summary: g.summary || (g.brand ? `Marka: ${g.brand}` : "Kayıtlı yardım bağlantısı."),
        source: "custom",
        isBrandMatch: false
      };

      const li = createGuideListItem(item, {
        showDelete: true,
        onDelete: () => {
          state.customGuides = state.customGuides.filter((x) => x.id !== g.id);
          safeWriteStorage(STORAGE_KEYS.customGuides, state.customGuides);
          renderCustomRegistry();
          if (state.currentRecord) renderMatchedGuides();
          showToast("Kayıtlı bağlantı kaldırıldı.");
        }
      });

      if (li) frag.appendChild(li);
    }

    els.customGuideList.appendChild(frag);
  }

  function setActiveTab(tab) {
    state.activeTab = tab;
    const mapping = [
      ["guides", els.tabGuides, els.panelGuides],
      ["json", els.tabJson, els.panelJson],
      ["audit", els.tabAudit, els.panelAudit]
    ];

    for (const [key, btn, panel] of mapping) {
      const selected = key === tab;
      btn.setAttribute("aria-selected", selected ? "true" : "false");
      panel.hidden = !selected;
    }
  }

  function handleCustomGuideSubmit(event) {
    event.preventDefault();
    els.customGuideError.hidden = true;
    els.customGuideErrorText.textContent = "";

    const title = Sec.normalizeSingleLine(els.guideTitle.value, Sec.MAX_FIELD_LEN.guideTitle);
    const validUrl = Sec.validateSafeUrl(els.guideUrl.value);
    const brand = Sec.normalizeSingleLine(els.guideBrand.value, Sec.MAX_FIELD_LEN.brand);
    const category = Sec.normalizeSingleLine(els.guideCategory.value, 40) || "all";
    const summary = Sec.normalizeSingleLine(els.guideSummary.value, Sec.MAX_FIELD_LEN.guideDesc);

    if (title.length < 3) {
      els.customGuideError.hidden = false;
      els.customGuideErrorText.textContent = "Lütfen en az 3 karakterlik bir bağlantı başlığı yazın.";
      els.guideTitle.focus();
      return;
    }

    if (!validUrl) {
      els.customGuideError.hidden = false;
      els.customGuideErrorText.textContent = "Yalnızca geçerli ve güvenli https:// ile başlayan adresler eklenebilir.";
      els.guideUrl.focus();
      return;
    }

    if (state.customGuides.length >= MAX_CUSTOM_GUIDES) {
      els.customGuideError.hidden = false;
      els.customGuideErrorText.textContent = `En fazla ${MAX_CUSTOM_GUIDES} özel bağlantı kaydedilebilir.`;
      return;
    }

    const exists = state.customGuides.some((g) => g.url === validUrl);
    if (exists) {
      els.customGuideError.hidden = false;
      els.customGuideErrorText.textContent = "Bu bağlantı zaten kayıtlı.";
      return;
    }

    const newGuide = {
      id: `custom-${Date.now().toString(36)}`,
      title,
      url: validUrl,
      brand,
      category,
      summary
    };

    state.customGuides = [newGuide, ...state.customGuides];
    safeWriteStorage(STORAGE_KEYS.customGuides, state.customGuides);
    els.customGuideForm.reset();
    renderCustomRegistry();
    if (state.currentRecord) renderMatchedGuides();
    showToast("Yeni yardım bağlantısı kaydedildi.");
  }

  function resetFormOnly() {
    els.deviceForm.reset();
    clearFieldErrors();
    updateCategoryDescription();
    updateLiveAnalysis();
    els.brand.focus();
  }

  function startNewIssue() {
    state.currentRecord = null;
    state.pendingDraft = null;
    state.pipelineState = "WAITING_FOR_ISSUE";
    safeRemoveStorage(STORAGE_KEYS.current);
    resetFormOnly();
    renderResultArea();
    updatePipelineUI();
    showToast("Yeni cihaz kaydı için form hazır.");
  }

  function handleRollback() {
    const confirmed = window.confirm(
      "Yerel cihaz kaydını ve mevcut denetim izini temizlemek istiyor musunuz? (Kayıtlı özel yardım bağlantılarınız korunur.)"
    );
    if (!confirmed) return;

    state.currentRecord = null;
    state.pendingDraft = null;
    state.auditLog = [];
    state.pipelineState = "WAITING_FOR_ISSUE";

    safeRemoveStorage(STORAGE_KEYS.current);
    safeRemoveStorage(STORAGE_KEYS.audit);

    resetFormOnly();
    renderResultArea();
    updatePipelineUI();
    showToast("Yerel kayıt ve denetim izi temizlendi.");
  }

  async function handleCopyJson() {
    if (!state.currentRecord) return;
    const text = JSON.stringify(state.currentRecord, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      showToast("JSON kaydı panoya kopyalandı.");
    } catch {
      showToast("Pano izni alınamadı; metni kutudan manuel kopyalayabilirsiniz.");
    }
  }

  function handleDownloadJson() {
    if (!state.currentRecord) return;
    const filename = `${state.currentRecord.issue_id}.json`;
    Sec.downloadJsonFile(filename, state.currentRecord);
    showToast("JSON dosyası indirildi.");
  }

  function bindEvents() {
    els.deviceForm.addEventListener("submit", handleReviewSubmit);
    els.resetFormBtn.addEventListener("click", resetFormOnly);
    els.newIssueBtn.addEventListener("click", startNewIssue);
    els.rollbackBtn.addEventListener("click", handleRollback);

    [els.brand, els.model, els.osVersion, els.releaseNote, els.symptom].forEach((input) => {
      input.addEventListener("input", () => {
        if (input.hasAttribute("aria-invalid")) {
          input.removeAttribute("aria-invalid");
          els.validationAlert.hidden = true;
        }
        updateLiveAnalysis();
      });
    });

    els.issue.addEventListener("change", () => {
      els.issue.removeAttribute("aria-invalid");
      els.validationAlert.hidden = true;
      updateCategoryDescription();
      updateLiveAnalysis();
    });

    // Onay modalı olayları
    els.consentCheckbox.addEventListener("change", () => {
      els.finalizeConfirmBtn.disabled = !els.consentCheckbox.checked;
    });
    els.cancelConfirmBtn.addEventListener("click", () => closeConfirmDialog(true));
    els.confirmDialogForm.addEventListener("submit", handleFinalizeConfirm);
    els.confirmDialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      closeConfirmDialog(true);
    });

    // Sekmeler
    els.tabGuides.addEventListener("click", () => setActiveTab("guides"));
    els.tabJson.addEventListener("click", () => setActiveTab("json"));
    els.tabAudit.addEventListener("click", () => setActiveTab("audit"));

    // Filtre çipleri
    document.querySelectorAll(".chip[data-filter]").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.activeFilter = chip.dataset.filter;
        renderMatchedGuides();
      });
    });

    // JSON işlemleri
    els.copyJsonBtn.addEventListener("click", handleCopyJson);
    els.downloadJsonBtn.addEventListener("click", handleDownloadJson);

    // Özel yardım bağlantısı formu
    els.customGuideForm.addEventListener("submit", handleCustomGuideSubmit);
  }

  function init() {
    bindElements();
    populateStaticOptions();
    loadPersistedState();
    bindEvents();
    updateLiveAnalysis();
    renderCustomRegistry();
    renderResultArea();
    updatePipelineUI();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
