# JARVIS pre prácu technika a vývojára

JARVIS začína tam, kde ešte nevznikol finálny výstup. Po obhliadke treba zachytiť zistenie, objednať ďalší krok a pripraviť podklad. Pri vývoji treba preložiť požiadavku používateľa na konkrétne zadanie a spôsob overenia. JARVIS drží tieto rozpracované veci spolu a pripraví ich na odovzdanie do príslušnej aplikácie.

| Oblasť | Typický vstup | Pracovný výstup |
| --- | --- | --- |
| BOZP | Zápis z obhliadky, nedostatok, podklady k úrazu, úprava pracovného postupu | Zistenie s miestom, opatrením, zodpovednou osobou, termínom a dôkazom nápravy |
| Ochrana pred požiarmi | Zmena prevádzky, podklady k požiarnemu poriadku, kontrola zariadenia | Rozpracovaný zápis s podkladmi a termínmi na odborné posúdenie |
| Vývoj aplikácií | Chyba v BOZP Audite, požiadavka do Safetyky, nový modul pre PiFox | Zadanie s opisom súčasného a očakávaného správania, podkladmi a kritériom overenia |

## Práca od vstupu po odovzdanie

1. **Zachytenie.** Založiť záznam pod klientom alebo aplikáciou. Zapísať pozorovanie vlastnými slovami a priložiť odkaz na dôkaz.
2. **Doplnenie.** Priradiť zodpovednosť, termín a ďalší krok. Pri vývoji zachytiť stav pred zmenou aj podmienku, podľa ktorej sa pozná hotová zmena.
3. **Kontrola.** Porovnať záznam s vlastnými podkladmi. Pri PO a BOZP bude mať citovaný predpis alebo podklad samostatné pole s verziou a dátumom kontroly. Záver o súlade potvrdí technik.
4. **Odovzdanie.** Použiť export jednotlivého záznamu v správe, BOZP Audite alebo ako text zadania v GitHube. Uzavretie zaznamenať po overení výsledku.

## Rozsah prvej verzie a ďalšie kroky

- **Hotové v PC verzii.** Jedno pracovné centrum, tri oblasti, záznamy s termínmi a zodpovednosťou, vyhľadávanie, stav, export Markdown a kontrola miestnych funkcií. Pôvodný plán, poznámky a miestne hlasové príkazy sú dostupné z menu.
- **Ďalšia etapa.** Šablóny pre zápis z obhliadky, nedostatok PO a zadanie zmeny aplikácie. Potom evidencia dôkazov a história zmien. Úspech sa dá overiť na jednej reálnej obhliadke a jednej požiadavke do aplikácie.
- **Prepojenia až po overení postupu.** Najprv ručné prenesenie exportu. Potom potvrdené prepojenie výstupu na konkrétny audit alebo GitHub issue. Prístupy a firemná dokumentácia sa pridávajú podľa reálnych oprávnení.
- **Hlas a AI.** Diktovanie zrýchľuje zber vstupov, technik výsledok potvrdzuje. Prvá verzia používa pravidlá a štruktúrované formuláre. Prípadný lokálny model by mal zmysel až po overení na konkrétnych dokumentoch a na danom PC.
