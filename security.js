/**
 * ham-z-astra — Güvenlik, Maskeleme ve Şema Modülü
 *
 * Bu modül yalnızca istemci tarafında veri doğrulama, hassas bilgi maskeleme
 * ve yapılandırılmış kayıt üretimi yapar. Bağlı cihazlara erişmez; yazılım
 * yükleme (flash) veya kilit sıfırlama/bypass işlevi içermez.
 */
(function (global) {
  "use strict";

  const MAX_RETRIES = 3;
  const MAX_FIELD_LEN = {
    brand: 60,
    model: 80,
    osVersion: 80,
    releaseNote: 200,
    symptom: 1000,
    guideTitle: 90,
    guideDesc: 180
  };

  /**
   * Harici yardım bağlantısını yalnızca güvenli HTTPS protokolüne izin verecek
   * şekilde doğrular; kullanıcı adı/şifre içeren veya geçersiz URL'leri reddeder.
   */
  function validateSafeUrl(raw) {
    if (typeof raw !== "string") return null;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 500) return null;

    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:") return null;
      if (parsed.username || parsed.password) return null;
      if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
      return parsed.href;
    } catch {
      return null;
    }
  }

  /**
   * URL alan adını güvenli şekilde gösterir.
   */
  function extractHostname(raw) {
    const valid = validateSafeUrl(raw);
    if (!valid) return "";
    try {
      return new URL(valid).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  }

  /**
   * Kontrol karakterlerini temizler ve uzunluk sınırını uygular.
   */
  function normalizeText(value, maxLen) {
    if (typeof value !== "string") return "";
    const cleaned = value
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .trim();
    return maxLen ? cleaned.slice(0, maxLen) : cleaned;
  }

  /**
   * Tek satırlık girdilerde satır sonu ve fazla boşlukları sadeleştirir.
   */
  function normalizeSingleLine(value, maxLen) {
    return normalizeText(value, maxLen).replace(/\s+/g, " ");
  }

  const REDACTION_RULES = [
    {
      kind: "Erişim Token / Anahtar",
      regex: /\b(Bearer\s+[A-Za-z0-9\-._~+/]+=*|gh[pousr]_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{20,}|sk-[A-Za-z0-9]{16,})\b/g,
      replacement: "[MASKELİ-TOKEN]"
    },
    {
      kind: "Şifre / Gizli Değer",
      regex: /(^|[\s,;("'])(şifre|sifre|parola|password|passwd|pwd|token|api[_\s-]?key|secret)\s*[:=]\s*([^\s,;)"']+)/gi,
      replacement: (_, prefix, key) => `${prefix}${key}=[MASKELİ-GİZLİ]`
    },
    {
      kind: "E-posta Adresi",
      regex: /\b([A-Za-z0-9._%+-])([A-Za-z0-9._%+-]*)@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g,
      replacement: (_, first, __, domain) => `${first}***@${domain}`
    },
    {
      kind: "Seri Numarası",
      regex: /(^|[\s,;("'])(S\/N|SN|Seri(?:\s*No|\s*Numarası)?|Serial(?:\s*No|\s*Number)?)\s*[:=#-]?\s*([A-Za-z0-9\-]{6,})/gi,
      replacement: (_, prefix, label) => `${prefix}${label}: [MASKELİ-SERİ]`
    },
    {
      kind: "IMEI Numarası",
      regex: /(?:IMEI\s*[:=#-]?\s*)?\b\d{15}\b/gi,
      replacement: "[MASKELİ-IMEI]"
    },
    {
      kind: "Kimlik Numarası",
      regex: /(^|[\s,;("'])(?:TC|T\.C\.|TCKN)\s*[:=#-]?\s*\d{11}\b/gi,
      replacement: (_, prefix) => `${prefix}[MASKELİ-KİMLİK]`
    },
    {
      kind: "Telefon Numarası",
      regex: /(?<!\d)(?:\+90|0)\s*5\d{2}[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}(?!\d)/g,
      replacement: "[MASKELİ-TEL]"
    }
  ];

  /**
   * Metin içindeki hassas alanları maskeler ve tespit edilen türleri döndürür.
   */
  function redactSensitiveText(input) {
    const raw = typeof input === "string" ? input : "";
    let redacted = raw;
    let totalMatches = 0;
    const kinds = new Set();

    for (const rule of REDACTION_RULES) {
      redacted = redacted.replace(rule.regex, (...args) => {
        totalMatches += 1;
        kinds.add(rule.kind);
        if (typeof rule.replacement === "function") {
          return rule.replacement(...args);
        }
        return rule.replacement;
      });
    }

    return {
      text: redacted,
      count: totalMatches,
      kinds: Array.from(kinds)
    };
  }

  /**
   * Kapsam dışı (bypass / kilit kırma / yazılım flashlama) talepleri tespit eder.
   * Otomatik engelleme yerine kullanıcıya net güvenlik sınırı notu gösterir.
   */
  const OUT_OF_SCOPE_REGEX = /(?:^|[\s,;("'])(bypass|frp\s*k[ıi]r|kilit\s*k[ıi]r|unlock\s*bypass|bootloader\s*unlock|flash(?:la|lama|ing)?|odin\s*rom|edl\s*mode|jailbreak|crack)(?=$|[\s,.;:!?)])/i;

  function mentionsOutOfScopeAction(text) {
    if (typeof text !== "string" || !text.trim()) return false;
    return OUT_OF_SCOPE_REGEX.test(text);
  }

  /**
   * WAITING_FOR_ISSUE kapısı doğrulaması.
   * README kurallarına uygun olarak eksik/belirsizse tek seferde en kritik
   * netleştirici soruyu döndürür.
   */
  function validateIssueInput(draft) {
    const brand = normalizeSingleLine(draft.brand, MAX_FIELD_LEN.brand);
    const model = normalizeSingleLine(draft.model, MAX_FIELD_LEN.model);
    const osVersion = normalizeSingleLine(draft.osVersion, MAX_FIELD_LEN.osVersion);
    const releaseNote = normalizeSingleLine(draft.releaseNote, MAX_FIELD_LEN.releaseNote);
    const issue = normalizeSingleLine(draft.issue, 40);
    const symptom = normalizeText(draft.symptom, MAX_FIELD_LEN.symptom);

    if (brand.length < 2) {
      return {
        valid: false,
        fieldId: "brand",
        question: "Hangi marka cihaz için kayıt oluşturuyorsunuz? (Örn: Samsung, Apple, Lenovo, Xiaomi)"
      };
    }

    if (model.length < 2) {
      return {
        valid: false,
        fieldId: "model",
        question: `${brand} cihazın tam model adını veya kodunu yazabilir misiniz? (Örn: Galaxy Tab A9, iPad 9. Nesil)`
      };
    }

    if (!issue) {
      return {
        valid: false,
        fieldId: "issue",
        question: "Karşılaştığınız ana sorun kategorisini seçebilir misiniz?"
      };
    }

    if (symptom.length < 10) {
      return {
        valid: false,
        fieldId: "symptom",
        question: "Sorunun ne zaman ve nasıl ortaya çıktığını kısaca yazar mısınız? (En az 10 karakter)"
      };
    }

    return {
      valid: true,
      fieldId: null,
      question: null,
      normalized: {
        brand,
        model,
        osVersion: osVersion || "Belirtilmedi",
        releaseNote: releaseNote || "Belirtilmedi",
        issue,
        symptom
      }
    };
  }

  /**
   * Handoff kaydı için okunabilir issue_id üretir.
   */
  function generateIssueId() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");

    let suffix = "";
    if (global.crypto && typeof global.crypto.getRandomValues === "function") {
      const bytes = new Uint8Array(2);
      global.crypto.getRandomValues(bytes);
      suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    } else {
      suffix = Math.floor(0x1000 + Math.random() * 0xefff).toString(16).toUpperCase();
    }
    return `HZA-${y}${m}${d}-${suffix}`;
  }

  /**
   * README sözleşmesine uygun yapılandırılmış el verme (handoff) kaydı oluşturur.
   */
  function buildHandoffRecord(options) {
    const {
      issueId,
      attempt,
      normalized,
      issueLabel,
      redaction,
      matchedGuideCount,
      outOfScopeFlag
    } = options;

    const status = attempt > MAX_RETRIES ? "ESCALATE_TO_HUMAN" : "ISSUE_CONFIRMED";
    const nowIso = new Date().toISOString();

    const evidence = [
      `Cihaz: ${normalized.brand} ${normalized.model}`,
      `Sistem / Sürüm: ${normalized.osVersion}`,
      `Sürüm Notu: ${normalized.releaseNote}`,
      `Kategori: ${issueLabel} (${normalized.issue})`,
      `Maskelenen Hassas Veri: ${redaction.count} adet${redaction.kinds.length ? ` (${redaction.kinds.join(", ")})` : ""}`,
      `Eşleşen Resmi / Kayıtlı Kaynak: ${matchedGuideCount} adet`
    ];

    if (outOfScopeFlag) {
      evidence.push("Kapsam Notu: Flashlama/bypass ifadesi algılandı; yalnızca resmi destek bağlantıları listelendi.");
    }

    return {
      issue_id: issueId,
      attempt,
      max_retries: MAX_RETRIES,
      status,
      confirmed_at: nowIso,
      device: {
        brand: normalized.brand,
        model: normalized.model,
        os_version: normalized.osVersion,
        release_note: normalized.releaseNote
      },
      issue: {
        category: normalized.issue,
        label: issueLabel,
        summary_redacted: redaction.text,
        redacted_fields: redaction.kinds,
        redaction_count: redaction.count
      },
      evidence,
      changes: [
        "Cihaz bilgisi ve maskelenmiş sorun kaydı yalnızca yerel tarayıcı belleğine (localStorage) yazıldı.",
        "Bağlı cihaza yazılım yükleme, kilit sıfırlama veya bypass işlemi uygulanmadı."
      ],
      rollback_plan: "Onay panelindeki 'Kaydı Temizle' eylemiyle yerel cihaz kaydını ve denetim izini silebilirsiniz."
    };
  }

  /**
   * Yerel JSON dosyasını güvenli şekilde indirir.
   */
  function downloadJsonFile(filename, data) {
    const safeName = normalizeSingleLine(filename, 80).replace(/[^a-zA-Z0-9._-]/g, "_") || "ham-z-astra-kayit.json";
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = safeName;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  global.HzaSecurity = {
    MAX_RETRIES,
    MAX_FIELD_LEN,
    validateSafeUrl,
    extractHostname,
    normalizeText,
    normalizeSingleLine,
    redactSensitiveText,
    mentionsOutOfScopeAction,
    validateIssueInput,
    generateIssueId,
    buildHandoffRecord,
    downloadJsonFile
  };
})(window);
