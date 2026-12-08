# JARVIS Desktop • lokálny PC agent

Nová natívna aplikácia (Python/Tkinter), samostatná od starej PWA. Bez webového servera, bez CDN a bez OpenAI API. Používa pevné loopback porty 11434/1234/1337 cez existujúci modul jarvis_local.py. ChatGPT vpravo hore je samostatný ručne otvorený odkaz, bez prenosu konverzácie.

## Prvé nastavenie (internet len na stiahnutie)
1. Stiahnite celý repozitár vetvy feature/local-ai. Nainštalujte Python 3.10+ s Tkinter (na Windows bežne súčasť inštalátora).
2. Vyberte jeden engine: Ollama (https://ollama.com), LM Studio (https://lmstudio.ai), Jan (https://jan.ai). Stiahnite lokálny model. V Ollama napr. ollama pull qwen3:4b; kvalita nástrojov závisí od modelu, vhodnejší je výkonnejší model ak to PC umožňuje.
3. Pre čítanie a úpravy Office/PDF jednorazovo nainštalujte balíky: py -3 -m pip install python-docx openpyxl pypdf. Offline potom fungujú bez ďalšieho sťahovania. Bez týchto balíkov fungujú textové súbory.
4. V Ollama pred štartom engine vypnite cloud: https://docs.ollama.com/faq (OLLAMA_NO_CLOUD=1 alebo disable_ollama_cloud v server.json); samotný launcher JARVIS nemení už bežiaci Ollama proces. LM Studio: lokálny API server port 1234; Jan: Local API Server port 1337. Používajte výhradne lokálne modely, vypnite MCP, vzdialené modely a cloud funkcie. Ak potrebujete lokálny token, nastavte príslušnú premennú JARVIS_JAN_KEY / JARVIS_LMSTUDIO_KEY / JARVIS_OLLAMA_KEY pred spustením. Nejde o platený API kľúč.
5. Pre úplné odpojenie vypnite Wi-Fi aj Ethernet alebo nakonfigurujte firewall engine (nezávisle od tejto aplikácie). Overte funkčnosť bez internetu.
6. Windows: dvojklik na START-JARVIS-DESKTOP.bat. Linux/macOS: python3 jarvis_desktop.py (Tkinter musí byť nainštalovaný).
7. Pridajte len pracovné priečinky, zvoľte engine, načítajte modely a pošlite otázku.

## Príklady
- Aký mám operačný systém a koľko voľného miesta na pracovných diskoch?
- Nájdi súbor, ktorého názov obsahuje MPP Manitou.
- Prečítaj tento dokument a vysvetli povinnosti vedúceho.
- V textovom dokumente zmeň konkrétny text. Zobrazí sa návrh; potvrď iba po kontrole.
- Vytvor nový textový súbor s osnovou auditu v povolenom priečinku.
- V súbore XLSX navrhni zmenu hodnoty konkrétnej bunky.

## Obmedzenia a ochrana údajov
- Žiadne príkazy shell, mazanie, automatické spúšťanie aplikácií ani automatické zmeny. Nečíta celý disk. Prístup len k ručne povoleným priečinkom; chránené/odkazované cesty sú odmietnuté. Dávajte pozor na dôverné súbory aj v povolených priečinkoch; filter názvov nie je úplná DLP ochrana.
- Názvové aj obsahové vyhľadávanie textu, Wordu, Excelu a PDF. Obsahové vyhľadávanie je limitované na menšie súbory a prvú extrahovanú časť (Office/PDF max. 12 000 znakov, bez OCR), nečitateľné súbory preskakuje. Nie je to kompletný index; výsledky nemusia byť úplné.
- Zápis textových súborov UTF-8; jednoduché jednoznačné nahradenie v jednom formátovanom Word úseku; jednotlivé bunky XLSX bez vzorcov a externých odkazov. Office knižnice nemusia zachovať všetky špeciálne prvky dokumentu. PDF je len na čítanie. Pred použitím na produkčných dokumentoch testujte na kópiách.
- Pred potvrdením nedochádza k zápisu. Pri zmene existujúceho súboru sa originál uloží do ~/.jarvis-desktop/backups; po potvrdení sa kontroluje odtlačok pôvodných dát. Zálohy obsahujú citlivý obsah, chráňte ich oprávneniami OS. Nové súbory sa vytvárajú výhradne bez prepísania existujúceho.
- Povolené priečinky a výber modelu sa ukladajú lokálne do ~/.jarvis-desktop/settings.json. Rozhovor je iba v pamäti aktuálnej relácie. Nevykonáva sa automatické odoslanie do ChatGPT ani automatický prechod na cloud.
- Nezávislý režim zatiaľ nemá hlas, trvalé vektorové indexovanie, OCR ani plnú automatizáciu OS. Odpovede modelu overujte, zvlášť BOZP a PO.
- Test základných súborových operácií: py -3 jarvis_desktop.py --self-test. Reálny model, GUI a Office úpravy vyžadujú samostatné otestovanie na cieľovom PC.
