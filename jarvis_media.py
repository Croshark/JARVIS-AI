"""Optional offline audio and OCR. Models must already exist locally."""
import os, shutil, subprocess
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
