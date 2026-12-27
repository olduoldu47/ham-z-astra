/**
 * ham-z-astra — Doğrulanmış Resmi Destek ve Yardım Kataloğu
 *
 * Dış sitelerden otomatik kazıma yapılmaz. Burada yalnızca üretici ve
 * platformların doğrulanmış resmi HTTPS destek bağlantıları yer alır.
 * Kilit kırma, bypass veya yetkisiz yazılım yükleme bağlantıları eklenmez.
 */
(function (global) {
  "use strict";

  const COMMON_BRANDS = [
    "Samsung",
    "Apple",
    "Lenovo",
    "Xiaomi",
    "Redmi",
    "POCO",
    "Huawei",
    "Honor",
    "Google",
    "OnePlus",
    "OPPO",
    "realme",
    "General Mobile",
    "Casper",
    "Reeder",
    "Nokia",
    "ASUS"
  ];

  const ISSUE_CATEGORIES = [
    {
      id: "battery-usb",
      label: "Şarj / Type-C bağlantı sorunu",
      shortLabel: "Şarj & Type-C",
      description: "Kablo algılamama, yavaş şarj, nem/aksesuar uyarısı veya PC veri bağlantısı kopması."
    },
    {
      id: "bootloop",
      label: "Açılışta takılma / yazılım hatası",
      shortLabel: "Açılış & Sistem",
      description: "Logoda kalma, yanıt vermeme, beklenmedik yeniden başlatma veya siyah ekran."
    },
    {
      id: "account-lock",
      label: "Sıfırlama sonrası hesap doğrulama (FRP / Aktivasyon)",
      shortLabel: "Hesap Doğrulama",
      description: "Cihaz sahibine ait Google / Apple hesabı ile resmi kurtarma ve doğrulama desteği."
    },
    {
      id: "update-issue",
      label: "Güncelleme veya sürüm sonrası sorun",
      shortLabel: "Sürüm & Güncelleme",
      description: "OTA güncellemesinin yarım kalması, depolama uyarısı veya sürüm kontrolü."
    },
    {
      id: "backup-data",
      label: "Yedekleme / veri kurtarma rehberi",
      shortLabel: "Yedekleme",
      description: "Servis veya sıfırlama öncesinde resmi bulut yedekleme ve geri yükleme adımları."
    },
    {
      id: "hardware",
      label: "Ekran / dokunmatik / yetkili servis",
      shortLabel: "Donanım & Servis",
      description: "Fiziksel hasar, dokunmatik tepkisizliği, parça ve yetkili onarım seçenekleri."
    }
  ];

  const ISSUE_LABEL_MAP = Object.fromEntries(
    ISSUE_CATEGORIES.map((c) => [c.id, c.label])
  );

  const OFFICIAL_GUIDES = [
    // Şarj / Type-C Bağlantı Sorunları
    {
      id: "off-samsung-charge",
      title: "Samsung Galaxy Şarj Olmuyor — Resmi Rehber",
      url: "https://www.samsung.com/tr/support/mobile-devices/what-to-do-if-your-samsung-galaxy-device-is-not-charging/",
      provider: "Samsung Türkiye",
      brands: ["samsung", "galaxy"],
      categories: ["battery-usb"],
      summary: "Kablo, adaptör, hızlı şarj ayarları ve şarj portu kontrol adımları.",
      source: "official"
    },
    {
      id: "off-samsung-tab-charge",
      title: "Samsung Galaxy Tab Şarj Sorun Giderme",
      url: "https://www.samsung.com/tr/support/mobile-devices/what-to-do-if-your-samsung-galaxy-tab-is-not-charging/",
      provider: "Samsung Türkiye",
      brands: ["samsung", "galaxy"],
      categories: ["battery-usb"],
      summary: "Tablet modellerinde adaptör uyumluluğu ve yavaş şarj kontrolleri.",
      source: "official"
    },
    {
      id: "off-samsung-wired",
      title: "Kablolu Şarj ve Nem Uyarısı Sorunları",
      url: "https://www.samsung.com/tr/support/mobile-devices/issues-with-wired-charging/",
      provider: "Samsung Türkiye",
      brands: ["samsung", "galaxy"],
      categories: ["battery-usb"],
      summary: "Hasarlı kablo, nem/toz algılama ve Type-C bağlantı hataları için resmi adımlar.",
      source: "official"
    },
    {
      id: "off-samsung-battery-tips",
      title: "Galaxy Pil ve Şarj İpuçları",
      url: "https://www.samsung.com/tr/support/galaxy-battery/charging-tip/",
      provider: "Samsung Türkiye",
      brands: ["samsung", "galaxy"],
      categories: ["battery-usb", "hardware"],
      summary: "Şarj sonrası açılmama ve yetkili servis yönlendirmesi dahil pil rehberi.",
      source: "official"
    },
    {
      id: "off-apple-charge",
      title: "Apple Şarj Olmuyor veya Yavaş Şarj Oluyor",
      url: "https://support.apple.com/tr-tr/108805",
      provider: "Apple Destek (TR)",
      brands: ["apple", "iphone", "ipad"],
      categories: ["battery-usb"],
      summary: "USB-C / Lightning kablo, adaptör ve İyileştirilmiş Pil Şarjı kontrolleri.",
      source: "official"
    },
    {
      id: "off-android-help-usb",
      title: "Android Resmi Yardım Merkezi",
      url: "https://support.google.com/android/?hl=tr",
      provider: "Google Android",
      brands: ["google", "android", "pixel", "xiaomi", "redmi", "poco", "oppo", "realme", "oneplus", "nokia", "general mobile", "casper", "reeder", "honor"],
      categories: ["battery-usb", "bootloop", "hardware"],
      summary: "Genel Android bağlantı, pil, donanım ve sistem sorun giderme belgeleri.",
      source: "official"
    },

    // Açılışta Takılma / Yazılım Hatası
    {
      id: "off-samsung-no-boot",
      title: "Samsung Galaxy Açılmıyorsa Ne Yapmalı?",
      url: "https://www.samsung.com/tr/support/mobile-devices/galaxy-phone-not-turning-on/",
      provider: "Samsung Türkiye",
      brands: ["samsung", "galaxy"],
      categories: ["bootloop"],
      summary: "Donma, siyah ekran ve açılışta kalma durumlarında güvenli yeniden başlatma adımları.",
      source: "official"
    },
    {
      id: "off-apple-restart",
      title: "Yanıt Vermeyen Apple Aygıtını Yeniden Başlatma",
      url: "https://support.apple.com/tr-tr/116940",
      provider: "Apple Destek (TR)",
      brands: ["apple", "iphone", "ipad"],
      categories: ["bootloop"],
      summary: "Ekran siyahsa veya açılışta takılıyorsa resmi zorla yeniden başlatma yönergesi.",
      source: "official"
    },
    {
      id: "off-lenovo-troubleshoot",
      title: "Lenovo Android Tablet Sorun Giderme Kılavuzu",
      url: "https://support.lenovo.com/tr/tr/solutions/ht100368",
      provider: "Lenovo Support TR",
      brands: ["lenovo"],
      categories: ["bootloop", "battery-usb", "hardware"],
      summary: "Kilitlenme, yanıt vermeme, dokunmatik tanılama ve açılmama için resmi Lenovo kılavuzu.",
      source: "official"
    },

    // Sıfırlama Sonrası Hesap Doğrulama (Yalnızca Resmi Hesap Kurtarma)
    {
      id: "off-google-recovery",
      title: "Google Hesap Kurtarma Yardımı",
      url: "https://accounts.google.com/signin/recovery",
      provider: "Google",
      brands: ["google", "android", "samsung", "lenovo", "xiaomi", "redmi", "poco", "oppo", "realme", "oneplus", "nokia", "general mobile", "casper", "reeder", "honor"],
      categories: ["account-lock"],
      summary: "Unutulan e-posta/şifre için yalnızca cihaz sahibine açık resmi Google kurtarma akışı.",
      source: "official"
    },
    {
      id: "off-apple-activation",
      title: "Apple iCloud / Aktivasyon Kilidi Desteği",
      url: "https://support.apple.com/tr-tr/108934",
      provider: "Apple Destek (TR)",
      brands: ["apple", "iphone", "ipad"],
      categories: ["account-lock"],
      summary: "Sahiplik doğrulama ve Aktivasyon Kilidi kaldırma için resmi Apple prosedürü.",
      source: "official"
    },
    {
      id: "off-apple-passcode",
      title: "Apple Parola Sıfırlama Resmi Kılavuzu",
      url: "https://support.apple.com/tr-tr/118430",
      provider: "Apple Destek (TR)",
      brands: ["apple", "iphone", "ipad"],
      categories: ["account-lock", "bootloop"],
      summary: "Unutulan ekran parolası sonrasında bilgisayar ve resmi araçla yeniden erişim adımları.",
      source: "official"
    },

    // Güncelleme / Sürüm Sonrası Sorun
    {
      id: "off-android-update",
      title: "Android Sürüm Kontrolü ve Güncelleme",
      url: "https://support.google.com/android/answer/7680439?hl=tr",
      provider: "Google Android",
      brands: ["google", "android", "samsung", "xiaomi", "redmi", "poco", "oppo", "realme", "oneplus", "nokia", "general mobile", "casper", "reeder", "honor"],
      categories: ["update-issue"],
      summary: "Android sürümü, güvenlik yaması ve derleme numarasını kontrol etme ve güncelleme adımları.",
      source: "official"
    },
    {
      id: "off-lenovo-upgrade",
      title: "Lenovo Android Yükseltme Matrisi",
      url: "https://support.lenovo.com/tr/tr/solutions/ht501098",
      provider: "Lenovo Support TR",
      brands: ["lenovo"],
      categories: ["update-issue"],
      summary: "Lenovo tablet modelleri için resmi OTA sürüm ve yükseltme planı tablosu.",
      source: "official"
    },

    // Yedekleme / Veri Kurtarma
    {
      id: "off-android-backup",
      title: "Android Verileri Yedekleme ve Geri Yükleme",
      url: "https://support.google.com/android/answer/2819582?hl=tr",
      provider: "Google Android",
      brands: ["google", "android", "samsung", "lenovo", "xiaomi", "redmi", "poco", "oppo", "realme", "oneplus", "nokia", "general mobile", "casper", "reeder", "honor"],
      categories: ["backup-data", "update-issue"],
      summary: "Cihaz verilerini Google Hesabına yedekleme ve uyumlu sürüme geri yükleme kılavuzu.",
      source: "official"
    },

    // Donanım & Yetkili Servis
    {
      id: "off-apple-repair",
      title: "Apple Resmi Servis ve Onarım Merkezi",
      url: "https://support.apple.com/tr-tr/iphone/repair",
      provider: "Apple Destek (TR)",
      brands: ["apple", "iphone", "ipad"],
      categories: ["hardware", "battery-usb"],
      summary: "Pil, ekran ve aksesuar arızalarında resmi garanti ve onarım başvurusu.",
      source: "official"
    },
    {
      id: "off-apple-support-home",
      title: "Resmi Apple Destek Ana Sayfa (TR)",
      url: "https://support.apple.com/tr-tr",
      provider: "Apple Destek (TR)",
      brands: ["apple", "iphone", "ipad"],
      categories: ["hardware", "update-issue", "backup-data"],
      summary: "Tüm Apple ürün grupları için destek, kılavuz ve randevu portalı.",
      source: "official"
    },
    {
      id: "off-lenovo-self-repair",
      title: "Lenovo Tablet Kendi Kendine Onarım ve Parça Kılavuzu",
      url: "https://support.lenovo.com/tr/tr/solutions/ht515951-tablet-product-self-repair-guidance",
      provider: "Lenovo Support TR",
      brands: ["lenovo"],
      categories: ["hardware"],
      summary: "Model koduna göre resmi parça, bakım kılavuzu ve yetkili servis bilgileri.",
      source: "official"
    }
  ];

  function matchesBrand(guide, rawBrand) {
    const brandNorm = (rawBrand || "").toLocaleLowerCase("tr-TR").trim();
    if (!brandNorm) return false;
    if (!Array.isArray(guide.brands) || guide.brands.length === 0) return false;
    return guide.brands.some((b) => {
      const target = b.toLocaleLowerCase("tr-TR");
      return brandNorm.includes(target) || target.includes(brandNorm);
    });
  }

  /**
   * Sorun kategorisi ve markaya göre resmi + kullanıcı kayıtlı bağlantıları sıralar.
   * Filtre: "all" | "official" | "custom" | "brand"
   */
  function matchGuides(options) {
    const {
      issue,
      brand,
      customGuides = [],
      filter = "all"
    } = options;

    const combined = [
      ...OFFICIAL_GUIDES,
      ...customGuides.map((g) => ({
        id: g.id,
        title: g.title,
        url: g.url,
        provider: g.provider || "Kayıtlı Bağlantı",
        brands: g.brand ? [g.brand.toLocaleLowerCase("tr-TR")] : [],
        categories: g.category ? [g.category] : ["all"],
        summary: g.summary || "Kullanıcı tarafından eklenen kayıtlı yardım bağlantısı.",
        source: "custom"
      }))
    ];

    // Önce sorun kategorisine uyanlar, ardından "all" işaretli özel bağlantılar.
    let items = combined.filter((item) => {
      if (!issue) return true;
      return item.categories.includes(issue) || item.categories.includes("all");
    });

    items = items.map((item) => ({
      ...item,
      isBrandMatch: matchesBrand(item, brand)
    }));

    if (filter === "official") {
      items = items.filter((item) => item.source === "official");
    } else if (filter === "custom") {
      items = items.filter((item) => item.source === "custom");
    } else if (filter === "brand") {
      items = items.filter((item) => item.isBrandMatch);
    }

    // Marka eşleşmesi en üstte, ardından resmi kaynaklar, ardından kullanıcı kayıtları.
    items.sort((a, b) => {
      if (a.isBrandMatch !== b.isBrandMatch) return a.isBrandMatch ? -1 : 1;
      if (a.source !== b.source) return a.source === "official" ? -1 : 1;
      return a.title.localeCompare(b.title, "tr-TR");
    });

    return items;
  }

  global.HzaGuides = {
    COMMON_BRANDS,
    ISSUE_CATEGORIES,
    ISSUE_LABEL_MAP,
    OFFICIAL_GUIDES,
    matchGuides
  };
})(window);
