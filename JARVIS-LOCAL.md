# JARVIS • lokálna AI (PC)

Aktualizácia existujúcej PWA v priečinku docs. Základný ChatGPT Plus režim zostáva. Lokálne AI sa nepripája na verejnej GitHub Pages; spúšťa sa samostatne na PC. Stačí jeden engine, nie všetky tri naraz.

## Spustenie
1. Rozbaľte celý repozitár vetvy feature/local-ai. Nainštalujte Python 3 (https://www.python.org/downloads/), na Windows povoľte Add Python to PATH.
2. Nainštalujte a spustite jeden z engine:
   - Ollama: https://ollama.com/ — v termináli napr. `ollama pull qwen3:4b`. Používajte lokálny model. Vypnite cloud podľa https://docs.ollama.com/faq (OLLAMA_NO_CLOUD=1 alebo disable_ollama_cloud v server.json), reštartujte Ollama. Port 11434.
   - LM Studio: https://lmstudio.ai/ — stiahnite lokálny chat model, Developer → Start server, port 1234.
   - Jan: https://jan.ai/ — stiahnite lokálny chat model, Local API Server → Start, host 127.0.0.1, port 1337, prefix /v1. Vypnite orchestráciu/MCP a nepoužívajte vzdialené modely.
3. Ak engine vyžaduje vlastný lokálny API token, pred spustením nastavte v termináli premennú JARVIS_JAN_KEY, JARVIS_LMSTUDIO_KEY alebo JARVIS_OLLAMA_KEY podľa zvoleného engine. Nejde o platený OpenAI API kľúč. Na Windows cmd napr. `set JARVIS_JAN_KEY=vas_lokalny_kluc`, následne `py -3 jarvis_local.py`. Kľúče neukladajte do GitHubu.
4. Windows: dvojklik na START-JARVIS-PC.bat. macOS/Linux: `python3 jarvis_local.py`. Otvorí sa http://127.0.0.1:8765.
5. Nastavenia → Lokálna AI → poskytovateľ → Načítať modely / test spojenia → vyberte model → Uložiť AI. Položte otázku. ChatGPT Plus zostáva samostatnou voľbou.

## Dôležité
- Bridge je viazaný len na loopback; žiadne CORS ani verejný tunel. Neposkytuje prístup z iPhonu. Používajte iba lokálne stiahnuté modely, s vypnutými cloudovými funkciami engine.
- Lokálny chat podporuje text, posledných 10 správ v aktuálnej relácii a voliteľné existujúce poznámky. Fotografie zatiaľ ostávajú cez ChatGPT. Hlas využíva rozhranie prehliadača; môže potrebovať internet. Lokálny režim neprechádza automaticky na cloud pri chybe.
- Údaje z pôvodnej GitHub Pages sú v inom úložisku prehliadača. Pred prechodom ich exportujte; automatický import nie je súčasťou tejto verzie.
- AI odpovede k legislatíve overujte; aplikácia nemá pripojenú právnu databázu.
- Pre menší PC začnite s 4B modelom, kvalitu a rýchlosť overte na svojom hardvéri.
