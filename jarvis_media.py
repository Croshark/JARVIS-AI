"""Optional offline audio and OCR. Models must already exist locally."""
import os, shutil, subprocess, sys, tempfile, wave
from pathlib import Path
import jarvis_agent as core
os.environ.setdefault("HF_HUB_OFFLINE","1")
os.environ.setdefault("TRANSFORMERS_OFFLINE","1")

def transcribe(path,model_dir):
    from faster_whisper import WhisperModel
    path=Path(path);model_dir=Path(model_dir)
    if not path.is_file() or path.stat().st_size>100*1024*1024 or not model_dir.is_dir():raise ValueError("Vyberte lokálny audio súbor a stiahnutý model Whisper.")
    model=WhisperModel(str(model_dir.resolve()),device="cpu",compute_type="int8",local_files_only=True)
    segments,_=model.transcribe(str(path),language="sk")
    return " ".join(s.text.strip() for s in segments)[:15000]

def ocr(roots,a):
    p=core.resolve(roots,a.get("root"),a.get("path",""))
    if p.suffix.lower() not in (".png",".jpg",".jpeg",".tif",".tiff",".bmp") or p.stat().st_size>core.MAX_FILE:raise ValueError("OCR podporuje lokálne obrázky do 20 MB.")
    from PIL import Image
    import pytesseract
    with Image.open(p) as image:
        if image.width*image.height>30000000:raise ValueError("Príliš veľký obrázok.")
        return {"path":a["path"],"text":pytesseract.image_to_string(image,lang="slk+eng",timeout=30)[:12000]}

def record_and_transcribe(model_dir,seconds=8):
    import sounddevice as sd
    if not 1<=seconds<=20:raise ValueError("Neplatná dĺžka nahrávky.")
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)/"voice.wav"
        audio=sd.rec(int(seconds*16000),samplerate=16000,channels=1,dtype="int16")
        sd.wait()
        with wave.open(str(path),"wb") as w:
            w.setnchannels(1);w.setsampwidth(2);w.setframerate(16000);w.writeframes(audio.tobytes())
        return transcribe(path,model_dir)

def speak(text,model):
    if sys.platform!="win32":raise ValueError("Prehrávanie je v tejto verzii určené pre Windows.")
    import winsound
    model=Path(model).resolve()
    if model.suffix.lower()!=".onnx" or not model.is_file() or not Path(str(model)+".json").is_file():raise ValueError("Vyberte lokálny model Piper ONNX aj s konfiguračným JSON.")
    text=str(text).strip()[:2500]
    if not text:raise ValueError("Nie je čo prečítať.")
    with tempfile.TemporaryDirectory() as d:
        wav=Path(d)/"response.wav";inp=Path(d)/"text.txt";inp.write_text(text,encoding="utf-8")
        env={**os.environ,"HF_HUB_OFFLINE":"1","TRANSFORMERS_OFFLINE":"1"}
        proc=subprocess.run([sys.executable,"-m","piper_tts","-m",str(model),"-f",str(wav),"--input-file",str(inp)],capture_output=True,timeout=120,env=env,check=False)
        if proc.returncode or not wav.is_file():raise ValueError("Piper zlyhal. Skontrolujte inštaláciu a kompatibilitu hlasu.")
        winsound.PlaySound(str(wav),winsound.SND_FILENAME)
