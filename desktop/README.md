# JARVIS 3.0 pre PC

JARVIS je pracovný vstup pre BOZP, ochranu pred požiarmi a vývoj aplikácií. Záznam z obhliadky, úloha pre klienta aj zadanie na úpravu aplikácie prechádzajú rovnakým postupom od zistenia cez termín až po overenie. [Koncepcia ďalšieho vývoja](KONCEPCIA.md).

## Spustenie na Windows

1. Nainštalujte [Node.js LTS](https://nodejs.org/) vo verzii 22 alebo novšej.
2. Stiahnite a rozbaľte celý repozitár. Priečinky `desktop` a `docs` musia byť vedľa seba.
3. Dvojklikom otvorte `desktop/start-windows.cmd`. Aplikácia sa otvorí v predvolenom prehliadači na [127.0.0.1:4317](http://127.0.0.1:4317/).
4. V Pracovnom centre rozbaľte **Nastavenie a skúška PC**. Nastavte oslovenie, tému a hlas. Tlačidlami si môžete overiť diktovanie, prehrávanie a lokálne ukladanie.
5. Na ukončenie zatvorte okno servera alebo v ňom stlačte Ctrl+C.

Na počítači s Node.js sa dá aplikácia spustiť aj príkazom `node desktop/server.mjs` z koreňa repozitára. Ak sa prehliadač neotvorí automaticky, použite adresu uvedenú v okne servera. Na diktovanie skúste Chrome, ak váš prehliadač nerozpoznáva reč. Hlasová služba prehliadača môže vyžadovať internet. Klávesnicový režim, pracovné záznamy, export a miestne príkazy fungujú aj bez internetu.

## Bežná práca

- **Nový záznam** eviduje zistenie alebo zadanie, klienta alebo aplikáciu, pracovisko alebo modul, zodpovednú osobu, termín, ďalší krok a podklady. Stav alebo text zmeníte otvorením riadka.
- **Stiahnuť Markdown** vyexportuje uloženú verziu jedného záznamu. Výstup sa dá použiť ako koncept správy alebo zadanie pre GitHub.
- **Nastavenia → Exportovať lokálne údaje** vytvorí JSON s históriou, poznámkami, jednoduchými úlohami a pracovnými záznamami.
- **Rozhovor** a **Diktovanie** podporujú miestne príkazy ako „koľko je hodín“, „aký je dnes dátum“, „pridaj úlohu: dohodnúť kontrolu“ a „zapamätaj si: potvrdiť termín obhliadky“.

PC režim nevyžaduje žiadny účet ani API kľúč. Pracovné dáta sa ukladajú v konkrétnom prehliadači pod adresou `127.0.0.1:4317`. Iný prehliadač, profil alebo adresa používa vlastné úložisko.

## Z obhliadky v BOZP Audite do JARVIS

1. V BOZP Audite vyberte **Nastavenia → Export zálohy JSON**. Pri voľnej kontrole môžete použiť aj tlačidlo **Záloha**.
2. V JARVIS otvorte **BOZP Audit**, vyberte exportovaný súbor a vyhľadajte audit podľa klienta, typu alebo dátumu.
3. Označte konkrétne nedostatky alebo stlačte **Označiť otvorené**. Tlačidlom **Prevziať označené** ich pridáte do Pracovného centra.
4. V Pracovnom centre filtrujte podľa klienta, oblasti alebo stavu. **Exportovať zobrazené** vytvorí Markdown s aktuálnym výberom. V zdrojovom audite si môžete porovnať pôvodné zistenie a fotodokumentáciu.

Náhľad číta zálohy do 128 MB. Podporuje voľné kontroly a nevyhovujúce odpovede z kontrolných zoznamov. JARVIS ukladá vybrané texty, polia nápravy a údaje o pôvode. Fotky a dôkazy zostávajú v BOZP Audite. Opakované načítanie zálohy zachová stav a úpravy v JARVIS. Pri starších voľných kontrolách bez identifikátora zistenia sa zhoda určuje podľa obsahu zistenia. Ak v BOZP Audite zmeníte jeho opis, miesto, opatrenie alebo právny odkaz, môže sa v novšej zálohe zobraziť ako nová položka.

Prepojenie je jednosmerné. Zmeny stavu a opatrení v JARVIS sa do BOZP Auditu neprenášajú.

## Mikrofón a diktovanie na Windows

- V časti **Diktovanie → Otestovať mikrofón → Overiť vstup mikrofónu** sledujte pohyb merača a názov zachyteného zariadenia. Tento test meria zvuk iba v prehliadači.
- Ak je vstup tichý, otvorte **Nastavenia Windows → Systém → Zvuk → Vstup** a vyberte mikrofón, ktorý chcete použiť.
- Tlačidlo **Vyskúšať diktovanie** skúša samostatne prepis v prehliadači. Povedzte krátku vetu, napríklad „koľko je hodín“. Ak sa prepis nevytvorí, Jarvis po chvíli počúvanie ukončí a zobrazí výsledok.
- Vo Windows 11 môžete použiť **Diktovať cez Windows**. Tlačidlo vyberie pole prepisu. Stlačte **Win + H**, povedzte vetu a potom text použite ako pracovný záznam, poznámku alebo príkaz. Pre slovenský prepis zvoľte slovenský vstup cez **Win + medzerník**. Windows používa online diktovanie. Funkcia je dostupná aj v poli otázky v Rozhovore. [Návod Microsoftu](https://support.microsoft.com/en-us/accessibility/windows/use-voice-typing-to-talk-instead-of-type-on-your-pc).
