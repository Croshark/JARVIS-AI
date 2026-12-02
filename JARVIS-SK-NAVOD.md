# JARVIS SK – aktualizácia 1.0

1. Rozbaľte ZIP. Otvorte svoj repozitár JARVIS-AI na GitHube (vetva main).
2. Add file → Upload files. Presuňte obsah rozbaleného priečinka (docs, public, src, index.html, vite.config.ts a tento návod), nie nadradený priečinok. Potvrďte Commit changes. Pôvodný dist nepoužívajte.
3. Settings → Pages → Source: Deploy from a branch → main → /docs → Save. Po úspešnom nasadení otvorte adresu uvedenú v Pages.
4. Na iPhone otvorte adresu v Safari → Zdieľať → Pridať na plochu. Vyskúšajte „Koľko je hodín?“ v základnom režime bez API. Ak mikrofón nefunguje, použite diktovanie na klávesnici. Slovenský hlas závisí od dostupných hlasov iOS.
5. Cloudová AI vyžaduje API poskytovateľa. Detekcia modelov načíta dostupné modely; vyberte model určený pre chat. Kľúč sa nezapisuje do GitHubu, ale je dostupný v pamäti prehliadača a po obnovení aplikácie sa musí zadať znova. Priame API volania môžu byť blokované CORS; na trvalú prevádzku odporúčame zabezpečený serverový proxy s autentifikáciou a limitmi. Nepoužívajte produkčný kľúč v klientovi.

Hotová verzia v docs je odvodená úpravou existujúceho JS balíka z pôvodného ZIP, nie novým Vite buildom. Zmenené zdroje sú priložené. V prípade ďalších úprav je potrebné spustiť npm ci a npm run build a preniesť výsledok do docs. Pôvodná aplikácia nepodporuje kalendár, fotografie, Siri ani prácu na pozadí. Základný režim nie je generatívna AI. Cloudové API a iPhone nie sú v tomto prostredí otestované.

Kontrola: syntax JavaScriptu a transpilačná kontrola zmenených TypeScript súborov; test vykreslenia, slovenského času, nastavení a vymazania histórie v Chromium s mobilným viewportom. Plný build a service worker v skutočnom webovom nasadení sa nepodarilo overiť pre obmedzenia prostredia.
