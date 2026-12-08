"""Native offline-first JARVIS. Run python jarvis_desktop.py."""
import json, queue, sys, threading, tkinter as tk, webbrowser
from tkinter import ttk, filedialog, messagebox
from pathlib import Path
import jarvis_agent as core
import jarvis_knowledge as knowledge

BG="#071415"; PANEL="#102426"; TEXT="#e7f7f5"; MUTED="#8bb4b2"; ACCENT="#57e8c5"
CONFIG=core.DATA/"settings.json"
def load():
    try:
        cfg=json.loads(CONFIG.read_text(encoding="utf-8"))
        return cfg if isinstance(cfg,dict) else {}
    except (OSError,ValueError): return {}
def persist(cfg):
    core.DATA.mkdir(parents=True,exist_ok=True)
    tmp=CONFIG.with_suffix(".tmp");tmp.write_text(json.dumps(cfg,ensure_ascii=False,indent=2),encoding="utf-8");tmp.replace(CONFIG)

class App:
    def __init__(self,win):
        self.win=win;win.title("JARVIS WORKSTATION • OFFLINE");win.geometry("1250x780");win.minsize(890,600);win.configure(bg=BG)
        cfg=load(); self.roots=[]
        for r in cfg.get("roots",[]):
            try: self.roots.append(str(core.root_path(r)))
            except (OSError,ValueError): pass
        self.last_answer=""; self.history=[]; self.pending=None;self.busy=False;self.jobs=queue.Queue();self.provider=tk.StringVar(value=cfg.get("provider","ollama"));self.model=tk.StringVar(value=cfg.get("model",""));self.status=tk.StringVar(value="LOKÁLNY REŽIM • čaká na model")
        style=ttk.Style();style.theme_use("clam");style.configure("TButton",background=PANEL,foreground=TEXT,padding=7);style.map("TButton",background=[("active","#1a4442")],foreground=[("disabled",MUTED)]);style.configure("TCombobox",fieldbackground=PANEL,foreground=TEXT);style.configure("TEntry",fieldbackground=PANEL,foreground=TEXT)
        def label(parent,text,size=10,color=MUTED): return tk.Label(parent,text=text,font=("Segoe UI",size),bg=parent["bg"],fg=color,anchor="w")
        top=tk.Frame(win,bg=BG);top.pack(fill="x",padx=20,pady=(16,8))
        label(top,"J A R V I S  /  D E S K T O P",20,ACCENT).pack(side="left")
        ttk.Button(top,text="ChatGPT ↗  (internet)",command=self.open_chatgpt).pack(side="right")
        tk.Label(win,textvariable=self.status,bg=BG,fg=MUTED,anchor="w").pack(fill="x",padx=22)
        settings=tk.Frame(win,bg=PANEL);settings.pack(fill="x",padx=20,pady=10)
        label(settings,"AI ENGINE",10,ACCENT).pack(side="left",padx=8)
        self.eng=ttk.Combobox(settings,textvariable=self.provider,values=["ollama","lmstudio","jan"],state="readonly",width=12);self.eng.pack(side="left",padx=4);self.eng.bind("<<ComboboxSelected>>",lambda e:self.model.set(""))
        self.model_box=ttk.Combobox(settings,textvariable=self.model,state="readonly",width=37);self.model_box.pack(side="left",padx=5)
        self.connect=ttk.Button(settings,text="Načítať lokálne modely",command=self.discover);self.connect.pack(side="left",padx=4,pady=6)
        ttk.Button(settings,text="Nastavenie offline",command=self.help).pack(side="right",padx=6)
        body=tk.PanedWindow(win,orient="horizontal",bg=BG,sashwidth=5);body.pack(fill="both",expand=True,padx=20,pady=(0,12))
        left=tk.Frame(body,bg=PANEL);center=tk.Frame(body,bg=PANEL);right=tk.Frame(body,bg=PANEL)
        body.add(left,minsize=205,width=260);body.add(center,minsize=350,width=550);body.add(right,minsize=230,width=350)
        label(left,"POVOLENÉ PRIEČINKY",12,ACCENT).pack(fill="x",padx=12,pady=10)
        self.roots_box=tk.Listbox(left,bg=BG,fg=TEXT,selectbackground="#28796c",borderwidth=0,highlightthickness=0,exportselection=False);self.roots_box.pack(fill="x",padx=10)
        self.add=ttk.Button(left,text="+ Pridať priečinok",command=self.add_root);self.add.pack(fill="x",padx=10,pady=5)
        self.remove=ttk.Button(left,text="Odobrať vybraný prístup",command=self.remove_root);self.remove.pack(fill="x",padx=10,pady=5)
        self.index_btn=ttk.Button(left,text="Aktualizovať znalostnú databázu",command=self.index_files);self.index_btn.pack(fill="x",padx=10,pady=5)
        label(left,"VYHĽADÁVANIE BEZ AI",11,ACCENT).pack(fill="x",padx=10,pady=(20,5))
        self.search_text=ttk.Entry(left);self.search_text.pack(fill="x",padx=10)
        self.by_content=tk.BooleanVar(value=False)
        tk.Checkbutton(left,text="Aj podľa obsahu",variable=self.by_content,bg=PANEL,fg=TEXT,selectcolor=BG,activebackground=PANEL,activeforeground=TEXT).pack(anchor="w",padx=10,pady=3)
        self.search=ttk.Button(left,text="Vyhľadať súbory",command=self.manual_search);self.search.pack(fill="x",padx=10,pady=5)
        self.results=tk.Text(left,bg=BG,fg=TEXT,wrap="word",height=10,borderwidth=0);self.results.pack(fill="both",expand=True,padx=10,pady=8);self.results.configure(state="disabled")
        label(center,"ROZHOVOR S JARVISOM",12,ACCENT).pack(fill="x",padx=12,pady=10)
        self.chat=tk.Text(center,bg=BG,fg=TEXT,wrap="word",font=("Segoe UI",11),borderwidth=0);self.chat.pack(fill="both",expand=True,padx=10);self.chat.configure(state="disabled");self.chat.tag_config("who",foreground=ACCENT,font=("Segoe UI",10,"bold"))
        self.question=tk.Text(center,height=4,bg=BG,fg=TEXT,insertbackground=TEXT,wrap="word",font=("Segoe UI",11));self.question.pack(fill="x",padx=10,pady=6)
        self.question.bind("<Control-Return>",lambda e:(self.send(),"break")[1])
        controls=tk.Frame(center,bg=PANEL);controls.pack(fill="x",padx=10,pady=(0,8))
        self.send_btn=ttk.Button(controls,text="Odoslať  •  Ctrl+Enter",command=self.send);self.send_btn.pack(side="right")
        self.clear=ttk.Button(controls,text="Nový rozhovor",command=self.clear_chat);self.clear.pack(side="left")
        self.voice_btn=ttk.Button(controls,text="Prepis audia",command=self.audio_file);self.voice_btn.pack(side="left",padx=4)
        self.record_btn=ttk.Button(controls,text="Mikrofón (8 s)",command=self.record_voice);self.record_btn.pack(side="left",padx=3)
        self.speak_btn=ttk.Button(controls,text="Prečítať",command=self.speak_answer);self.speak_btn.pack(side="left",padx=3)
        label(right,"KONTROLA ZMIEN",12,ACCENT).pack(fill="x",padx=12,pady=10)
        self.preview=tk.Text(right,bg=BG,fg=TEXT,wrap="word",borderwidth=0);self.preview.pack(fill="both",expand=True,padx=10);self.preview.configure(state="disabled")
        self.accept=ttk.Button(right,text="Potvrdiť a uložiť so zálohou",command=self.apply_change,state="disabled");self.accept.pack(fill="x",padx=10,pady=6)
        self.reject=ttk.Button(right,text="Zamietnuť návrh",command=self.reject_change,state="disabled");self.reject.pack(fill="x",padx=10,pady=(0,8))
        self.set_text(self.preview,"Žiadne zmeny. JARVIS nebude meniť súbory bez vášho potvrdenia.")
        self.refresh_roots();self.add_chat("JARVIS","Som pripravený. Pridajte pracovný priečinok a spustite lokálny model. Môžem vyhľadávať súbory, čítať dokumenty a navrhovať úpravy.")
        self.win.after(100,self.poll)
    def save(self):
        persist({"roots":self.roots,"provider":self.provider.get(),"model":self.model.get()})
    def add_chat(self,who,text):
        self.chat.configure(state="normal");self.chat.insert("end",who+"\n","who");self.chat.insert("end",str(text)+"\n\n");self.chat.configure(state="disabled");self.chat.see("end")
    def set_text(self,widget,text):
        widget.configure(state="normal");widget.delete("1.0","end");widget.insert("end",text);widget.configure(state="disabled")
    def refresh_roots(self):
        self.roots_box.delete(0,"end")
        for i,p in enumerate(self.roots): self.roots_box.insert("end",f"{i+1}  {p}")
    def add_root(self):
        if self.busy or self.pending: return
        path=filedialog.askdirectory(title="Sprístupniť priečinok JARVIS")
        if not path:return
        try:
            p=str(core.root_path(path))
            if p not in self.roots:
                if not messagebox.askyesno("Prístup k súborom",f"JARVIS bude môcť čítať dokumenty v tomto priečinku a navrhovať ich úpravy:\n{p}\n\nPovoliť?"):return
                self.roots.append(p);self.save();self.refresh_roots()
        except Exception as e: messagebox.showerror("Priečinok",str(e))
    def remove_root(self):
        if self.busy or self.pending:return
        sel=self.roots_box.curselection()
        if sel:
            self.roots.pop(sel[0]);self.history=[];self.save();self.refresh_roots()
            try:knowledge.purge(self.roots)
            except Exception as e:messagebox.showerror("Index",str(e))
    def locked(self,value):
        self.busy=value
        for b in (self.add,self.remove,self.search,self.connect,self.send_btn,self.clear,self.index_btn,self.voice_btn,self.record_btn,self.speak_btn): b.configure(state="disabled" if value or self.pending else "normal")
        self.eng.configure(state="disabled" if value or self.pending else "readonly");self.model_box.configure(state="disabled" if value or self.pending else "readonly")
        self.accept.configure(state="normal" if self.pending and not value else "disabled")
        self.reject.configure(state="normal" if self.pending and not value else "disabled")
    def start(self,fn):
        if self.busy or self.pending:return
        self.locked(True)
        def job():
            try:self.jobs.put(("done",fn()))
            except Exception as e:self.jobs.put(("error",str(e)[:500]))
        threading.Thread(target=job,daemon=True).start()
    def poll(self):
        try:
            while True:
                typ,data=self.jobs.get_nowait()
                if typ=="log":self.status.set("LOKÁLNY REŽIM • "+data);continue
                if typ=="error":self.locked(False);self.status.set("Lokálna operácia zlyhala");self.add_chat("JARVIS",data);continue
                kind,result=data
                if kind=="models":
                    self.model_box["values"]=result
                    if self.model.get() not in result:self.model.set(result[0] if result else "")
                    self.save();self.status.set(f"LOKÁLNY REŽIM • {len(result)} dostupných modelov")
                elif kind=="search":
                    self.set_text(self.results,"\n".join(f"R{x['root']} / {x['path']}" for x in result["matches"]) or "V prehľadanom rozsahu sa nič nenašlo.");self.status.set("Vyhľadávanie dokončené • výsledky nemusia byť úplné")
                elif kind=="index":
                    self.status.set("Lokálny index aktualizovaný");self.set_text(self.results,json.dumps(result,ensure_ascii=False,indent=2))
                elif kind=="audio":
                    self.question.insert("end",result);self.status.set("Offline prepis pripravený")
                elif kind=="spoken":
                    self.status.set("Lokálne čítanie dokončené")
                elif kind=="answer":
                    question,answer,pending=result
                    self.last_answer=answer
                    self.add_chat("JARVIS",answer);self.history.extend([{"role":"user","content":question},{"role":"assistant","content":answer}]);self.history=self.history[-16:];self.pending=pending
                    if pending:self.set_text(self.preview,pending["absolute"]+"\n\n"+pending["preview"]);self.status.set("Čaká na potvrdenie úpravy")
                    else:self.status.set("LOKÁLNY REŽIM • pripravený")
                self.locked(False)
        except queue.Empty:pass
        self.win.after(100,self.poll)
    def index_files(self):
        if not self.roots:messagebox.showinfo("Znalosti","Pridajte pracovný priečinok.");return
        if not messagebox.askyesno("Lokálna databáza","Vytvoriť trvalý lokálny index textu z povolených priečinkov? Index obsahuje kópie úryvkov dokumentov."):return
        roots=self.roots[:];self.start(lambda:("index",knowledge.build(roots,lambda s:self.jobs.put(("log",s)))))
    def audio_file(self):
        audio=filedialog.askopenfilename(title="Vyberte lokálny zvukový súbor",filetypes=[("Audio","*.wav *.mp3 *.m4a *.flac *.ogg"),("Všetky súbory","*.*")])
        if not audio:return
        model=filedialog.askdirectory(title="Priečinok stiahnutého modelu Faster Whisper")
        if not model:return
        def job():
            from jarvis_media import transcribe
            return ("audio",transcribe(audio,model))
        self.start(job)
    def record_voice(self):
        if self.busy or self.pending:return
        model=filedialog.askdirectory(title="Lokálny model Faster Whisper")
        if not model:return
        if not messagebox.askyesno("Mikrofón","Nahrať 8 sekúnd zvuku a spracovať ho lokálne?"):return
        self.status.set("Nahrávam 8 sekúnd…")
        def job():
            from jarvis_media import record_and_transcribe
            return ("audio",record_and_transcribe(model))
        self.start(job)
    def speak_answer(self):
        if self.busy or self.pending or not self.last_answer:return
        model=filedialog.askopenfilename(title="Lokálny Piper hlas",filetypes=[("ONNX hlas","*.onnx")])
        if not model:return
        text=self.last_answer
        def job():
            from jarvis_media import speak
            speak(text,model)
            return ("spoken",None)
        self.start(job)
    def discover(self):
        p=self.provider.get();self.status.set("Overujem lokálny engine…");self.start(lambda:("models",core.available(p)))
    def manual_search(self):
        q=self.search_text.get().strip();roots=self.roots[:];content=self.by_content.get()
        if q:self.start(lambda:("search",core.find_files(roots,q,content)))
    def send(self):
        if self.busy or self.pending:return
        q=self.question.get("1.0","end").strip()
        if not q:return
        if len(q)>15000:messagebox.showerror("Otázka","Skráťte otázku na 15 000 znakov.");return
        p,m=self.provider.get(),self.model.get()
        if not m:messagebox.showinfo("Lokálny engine","Najprv načítajte modely.");return
        self.save();roots=self.roots[:];history=self.history[:];self.question.delete("1.0","end");self.add_chat("VY",q)
        self.start(lambda:("answer",(q,*core.agent(p,m,roots,history,q,lambda s:self.jobs.put(("log",s))))))
    def apply_change(self):
        if not self.pending or self.busy:return
        if not messagebox.askyesno("Potvrdenie zápisu",f"Zapísať zobrazenú zmenu?\n{self.pending['absolute']}"):return
        try:
            backup=core.apply(self.roots,self.pending);self.add_chat("JARVIS","Uložené: "+self.pending["absolute"]+"\nZáloha: "+backup);self.history.append({"role":"assistant","content":"Používateľ potvrdil zmenu. Zápis prebehol úspešne."});self.reject_change()
        except Exception as e:messagebox.showerror("Zápis zlyhal",str(e));self.reject_change()
    def reject_change(self):
        self.pending=None;self.set_text(self.preview,"Žiadne čakajúce zmeny.");self.locked(False);self.status.set("LOKÁLNY REŽIM • pripravený")
    def clear_chat(self):
        self.history=[];self.last_answer="";self.set_text(self.chat,"")
    def open_chatgpt(self):
        if messagebox.askyesno("Internet","Otvoriť ChatGPT v prehliadači? Žiadne súbory ani otázky JARVIS sa automaticky neodošlú."):webbrowser.open("https://chatgpt.com/")
    def help(self):
        messagebox.showinfo("Offline režim","Nainštalujte jeden engine a stiahnite model vopred. Ollama: vypnite cloud (OLLAMA_NO_CLOUD=1 pred štartom servera). LM Studio a Jan: používajte lokálne modely a vypnite vzdialené funkcie/MCP. Pre úplnú izoláciu odpojte internet alebo zablokujte odchádzajúce pripojenia engine. JARVIS volá len 127.0.0.1. ChatGPT v rohu je výlučne ručný odkaz. Podrobnosti: JARVIS-DESKTOP.md")

if __name__=="__main__":
    if "--self-test" in sys.argv:core.self_test()
    else:
        win=tk.Tk();App(win);win.mainloop()
