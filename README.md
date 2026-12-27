# ham-z-astra
Yapıok işte
# Type-C Mobil Hata Giderme — Çok Ajanlı Pipeline

## Temel Kurallar
- **Sorun söylenmeden önce devreye girme.** İstemci sorunu açıkça tanımlamadan ve bağlam (cihaz türü, hata belirtisi, varsa log) sunmadan hiçbir ajan başlatılmaz.
- **Sıralı el verme (handoff).** Her ajan kendi görevini tamamlar, yapılandırılmış çıktı üretir ve bir sonraki ajana aktarır.

## Ajan Görevleri
1. **Ajan 1 — Teşhis:** İstemci beyanı ve bağlanan cihazdan alınan logları analiz eder; kök nedeni ve kanıtları 2. Ajan'a gönderir.
2. **Ajan 2 — Çözüm & Yapılandırma:** Çözüm yöntemini belirler, gerekli yapılandırma/komut paketini hazırlar ve 3. Ajan'a gönderir.
3. **Ajan 3 — Uygulama:** Yapılandırmayı tanımlı kapsamda uygular, çıktı/durum raporunu 4. Ajan'a gönderir.
4. **Ajan 4 — Kontrol & Geri Bildirim:** Sonucu doğrular. Hata varsa hangi ajanın adımının hatalı olduğunu belirtip geri gönderir (ör. teşhis yanlışsa 1'e, yapılandırma eksikse 2'ye); doğrulandıysa süreci kapatır.

## Güvenlik ve Operasyon Kuralları (Eklenenler)
- **İstemci doğrulama kapısı:** Sorun metni boşsa veya belirsizse pipeline `WAITING_FOR_ISSUE` durumunda kalır; tek seferde en kritik netleştirici soruyu sorar.
- **İnsan onayı (HITL):** Fabrika sıfırlama, veri silme, bootloader/firmware yazma veya yetki yükseltme gibi kalıcı/riskli işlemlerde 3. Ajan kullanıcı onayı olmadan çalışmaz.
- **Sözleşmeli el verme (JSON/Schema):** Ajanlar arası mesajlarda `issue_id`, `attempt`, `evidence`, `changes`, `rollback_plan` ve `status` alanları zorunludur.
- **Döngü ve zaman aşımı sınırı:** 4. Ajan kaynaklı geri dönüşlerde maksimum deneme sayısı (ör. `max_retries = 3`) koy; aşıldığında `ESCALATE_TO_HUMAN` durumuna geç.
- **Geri alma (Rollback) zorunluluğu:** 2. Ajan her yapılandırma için geri alma adımını yazmak zorundadır; 3. Ajan değişiklik öncesi anlık durum/yedek kaydı alır.
- **Kapsam ve gizlilik (Redaction):** Loglardaki token, şifre, kişisel kimlik ve cihaz seri numaraları ajanlara gitmeden maskelenir.
- **Model/kota dayanıklılığı:** Ücretsiz Claude erişimi kota veya rate-limit verirse iş kuyruğu duraklatılır; otomatik yeniden deneme veya yapılandırılmış yedek sağlayıcı kuralı uygulanır.
- **Denetim izi (Audit log):** Her ajanın girişi, çıkışı, uygulanan komut ve onay zamanı `attempt` bazında kaydedilir.

