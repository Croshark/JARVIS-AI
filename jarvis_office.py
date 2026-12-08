"""Offline structured artifact generation. No arbitrary code, formulas, or remote assets."""
import csv, io, json, math, re, unicodedata
from pathlib import Path
import jarvis_agent as core

def string(v, limit=20000):
    if not isinstance(v,str) or len(v)>limit: raise ValueError("Neplatný alebo príliš dlhý text.")
    return v

def rows(v, limit=5000):
    if not isinstance(v,list) or not v or len(v)>limit: raise ValueError("Neplatný počet riadkov.")
    width=len(v[0]) if isinstance(v[0],list) else 0
    if not 1<=width<=60: raise ValueError("Neplatný počet stĺpcov.")
    for row in v:
        if not isinstance(row,list) or len(row)!=width: raise ValueError("Riadky musia mať rovnakú dĺžku.")
        for cell in row:
            if not isinstance(cell,(str,int,float,bool,type(None))) or isinstance(cell,str) and len(cell)>10000 or isinstance(cell,float) and not math.isfinite(cell):
                raise ValueError("Neplatná hodnota bunky.")
    return v

def sections(spec):
    sec=spec.get("sections",[])
    if not isinstance(sec,list) or not sec or len(sec)>60: raise ValueError("Dokument potrebuje 1 až 60 sekcií.")
    for s in sec:
        if not isinstance(s,dict): raise ValueError("Neplatná sekcia.")
        string(s.get("heading",""),300);string(s.get("text",""))
        if "table" in s: rows(s["table"],300)
    return sec

def font_path():
    for path in [Path.home()/".jarvis-desktop"/"fonts"/"DejaVuSans.ttf",Path("C:/Windows/Fonts/arial.ttf"),Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),Path("/System/Library/Fonts/Supplemental/Arial.ttf")]:
        if path.is_file():return path
    raise ValueError("Pre PDF vložte lokálny font DejaVuSans.ttf do ~/.jarvis-desktop/fonts/.")

def make_docx(title, sec):
    from docx import Document
    from docx.shared import Pt, RGBColor, Cm
    d=Document(); style=d.styles["Normal"];style.font.name="Calibri";style.font.size=Pt(11)
    for s in d.sections:
        s.top_margin=s.bottom_margin=Cm(2);s.left_margin=s.right_margin=Cm(2.2)
        s.header.paragraphs[0].text="JARVIS  |  PRACOVNÝ DOKUMENT"
    d.add_heading(title,0)
    for s in sec:
        if s.get("heading"):d.add_heading(s["heading"],1)
        for line in s.get("text","").splitlines():
            if line.strip():d.add_paragraph(line)
        if "table" in s:
            data=s["table"];t=d.add_table(rows=0,cols=len(data[0]));t.style="Table Grid"
            for i,row in enumerate(data):
                cells=t.add_row().cells
                for c,v in zip(cells,row):
                    c.text="" if v is None else str(v)
                    if i==0:
                        for r in c.paragraphs[0].runs:r.bold=True
    buf=io.BytesIO();d.save(buf);return buf.getvalue()

def make_pdf(title,sec):
    from fpdf import FPDF
    pdf=FPDF();pdf.set_auto_page_break(True,margin=18);pdf.add_font("Local",fname=str(font_path()));pdf.add_page()
    def line(text,size=11):
        pdf.set_font("Local",size=size);pdf.set_x(pdf.l_margin);pdf.multi_cell(0,size*.48,text)
    line(title,20);pdf.ln(3)
    for s in sec:
        if s.get("heading"):line(s["heading"],14)
        line(s.get("text",""))
        for row in s.get("table",[]):line(" | ".join("" if c is None else str(c) for c in row),10)
        pdf.ln(3)
    return bytes(pdf.output())

def make_pptx(title,sec):
    from pptx import Presentation
    from pptx.util import Inches,Pt
    p=Presentation();p.slide_width=Inches(13.333);p.slide_height=Inches(7.5)
    slide=p.slides.add_slide(p.slide_layouts[0]);slide.shapes.title.text=title
    slide.placeholders[1].text="Pracovný návrh | JARVIS"
    for s in sec:
        text=s.get("text","")
        if "table" in s:text+="\n"+"\n".join(" | ".join(str(v) for v in r) for r in s["table"])
        if len(text)>1200:raise ValueError("Prezentácia: skráťte každú sekciu na 1200 znakov.")
        slide=p.slides.add_slide(p.slide_layouts[1]);slide.shapes.title.text=s.get("heading") or title
        tf=slide.placeholders[1].text_frame;tf.text=text
        for para in tf.paragraphs:para.font.size=Pt(20)
    buf=io.BytesIO();p.save(buf);return buf.getvalue()

def source_data(roots,spec):
    src=spec.get("source")
    if not isinstance(src,dict):raise ValueError("Chýba zdroj.")
    p=core.resolve(roots,src.get("root"),src.get("path",""))
    b=core.file_bytes(p)
    if p.suffix.lower() in (".csv",".tsv"):
        text=b.decode("utf-8-sig");delimiter="\t" if p.suffix.lower()==".tsv" else src.get("delimiter",",")
        if delimiter not in (",",";","\t"):raise ValueError("Neplatný oddeľovač.")
        data=[]
        for r in csv.reader(io.StringIO(text),delimiter=delimiter):
            data.append(r)
            if len(data)>10001:raise ValueError("Zdroj presahuje 10 000 dátových riadkov.")
    elif p.suffix.lower()==".xlsx":
        from openpyxl import load_workbook
        core.office_guard(b);wb=load_workbook(io.BytesIO(b),read_only=True,data_only=True,keep_links=False)
        try:
            sheet=wb[src["sheet"]] if src.get("sheet") else wb.active
            if (sheet.max_row or 0)>10001 or (sheet.max_column or 0)>60:raise ValueError("Hárok presahuje limit.")
            data=[list(r) for r in sheet.iter_rows(values_only=True,max_row=min(sheet.max_row or 10002,10002),max_col=min(sheet.max_column or 61,61))]
        finally:wb.close()
    else:raise ValueError("Zdroj musí byť CSV, TSV alebo XLSX.")
    if not data or len(data)>10001:raise ValueError("Neplatný rozsah dát.")
    header=[str(c) for c in data[0]]
    if len(set(header))!=len(header):raise ValueError("Stĺpce musia mať jedinečné názvy.")
    return header,data[1:],f"R{src['root']}/{src['path']}"

def aggregate(roots,spec):
    from collections import defaultdict
    header,data,source=source_data(roots,spec)
    group=spec.get("group");value=spec.get("value");op=spec.get("op","count")
    if group not in header or op not in ("count","sum","mean") or op!="count" and value not in header:raise ValueError("Neplatné stĺpce alebo operácia.")
    gi=header.index(group);vi=header.index(value) if op!="count" else None
    acc=defaultdict(list);skipped=0
    for row in data:
        if gi>=len(row) or row[gi] in (None,""):skipped+=1;continue
        name=str(row[gi])[:200]
        try:
            if op=="count":num=1
            else:
                x=row[vi]
                if isinstance(x,bool) or x in (None,""):raise ValueError()
                num=float(str(x).strip().replace(",","."))
                if not math.isfinite(num):raise ValueError()
        except (ValueError,TypeError,IndexError):skipped+=1;continue
        acc[name].append(num)
        if len(acc)>100:raise ValueError("Príliš veľa skupín; limit 100.")
    if not acc:raise ValueError("Žiadne použiteľné údaje.")
    result=[[group,op if op=="count" else f"{op} {value}"]]+[[k,len(v) if op=="count" else math.fsum(v) if op=="sum" else math.fsum(v)/len(v)] for k,v in sorted(acc.items())]
    return {"rows":result,"source":source,"skipped":skipped,"processed":sum(len(v) for v in acc.values()),"operation":op}

def make_xlsx(title,data,chart=None,metadata=None):
    import xlsxwriter
    buf=io.BytesIO();wb=xlsxwriter.Workbook(buf,{"in_memory":True,"strings_to_formulas":False,"strings_to_urls":False})
    sheet=wb.add_worksheet("Údaje");head=wb.add_format({"bold":True,"bg_color":"#164A50","font_color":"white","text_wrap":True})
    for i,r in enumerate(data):
        for j,v in enumerate(r):
            if isinstance(v,str):sheet.write_string(i,j,v,head if i==0 else None)
            else:sheet.write(i,j,v,head if i==0 else None)
    sheet.freeze_panes(1,0);sheet.autofilter(0,0,len(data)-1,len(data[0])-1);sheet.set_column(0,len(data[0])-1,22)
    if chart and len(data)>1 and len(data[0])>=2:
        if chart not in ("column","line","bar","pie"):raise ValueError("Neplatný typ grafu.")
        if any(not isinstance(r[1],(int,float)) or isinstance(r[1],bool) for r in data[1:]):raise ValueError("Graf vyžaduje číselný druhý stĺpec.")
        if chart=="pie" and (any(r[1]<0 for r in data[1:]) or sum(r[1] for r in data[1:])<=0):raise ValueError("Koláčový graf vyžaduje nezáporné hodnoty a kladný súčet.")
        c=wb.add_chart({"type":chart});c.add_series({"name":str(data[0][1]),"categories":["Údaje",1,0,len(data)-1,0],"values":["Údaje",1,1,len(data)-1,1]});c.set_title({"name":title});sheet.insert_chart(1,len(data[0])+2,c)
    if metadata:
        info=wb.add_worksheet("Zdroj");info.set_column(0,1,45)
        for i,(k,v) in enumerate(metadata.items()):
            info.write_string(i,0,str(k));info.write_string(i,1,str(v))
    wb.close();return buf.getvalue()

def make_png(title,data,kind):
    from matplotlib.figure import Figure
    from matplotlib.backends.backend_agg import FigureCanvasAgg
    if not 2<=len(data)<=61 or len(data[0])<2:raise ValueError("Graf potrebuje 1 až 60 dátových riadkov a dva stĺpce.")
    labels=[str(r[0]) for r in data[1:]];values=[r[1] for r in data[1:]]
    if any(not isinstance(v,(int,float)) or isinstance(v,bool) or not math.isfinite(v) for v in values):raise ValueError("Druhý stĺpec musí byť číselný.")
    fig=Figure(figsize=(10,5.6),layout="constrained");ax=fig.subplots()
    if kind=="line":ax.plot(labels,values,marker="o")
    elif kind=="bar":ax.barh(labels,values)
    elif kind=="pie":
        if any(v<0 for v in values) or sum(values)<=0:raise ValueError("Koláčový graf vyžaduje nezáporné hodnoty a kladný súčet.")
        ax.pie(values,labels=labels,autopct="%1.0f%%")
    elif kind=="column":ax.bar(labels,values)
    else:raise ValueError("Neplatný graf.")
    if kind in ("line","column"):ax.tick_params(axis="x",labelrotation=35)
    ax.set_title(title);buf=io.BytesIO();FigureCanvasAgg(fig).print_png(buf);return buf.getvalue()

def template_doc(roots,spec):
    from docxtpl import DocxTemplate
    from jinja2.sandbox import SandboxedEnvironment
    from jinja2 import StrictUndefined
    t=spec.get("template")
    if not isinstance(t,dict):raise ValueError("Chýba Word šablóna.")
    p=core.resolve(roots,t.get("root"),t.get("path",""))
    if p.suffix.lower()!=".docx":raise ValueError("Šablóna musí byť DOCX.")
    b=core.file_bytes(p);core.office_guard(b)
    data=spec.get("fields")
    if not isinstance(data,dict) or len(data)>80 or any(not isinstance(k,str) or not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{0,60}",k) or not isinstance(v,str) or len(v)>20000 for k,v in data.items()):raise ValueError("Polia šablóny musia byť jednoduché textové hodnoty.")
    env=SandboxedEnvironment(undefined=StrictUndefined,autoescape=True)
    env.globals.clear()
    d=DocxTemplate(io.BytesIO(b));d.render(data,jinja_env=env,autoescape=True);buf=io.BytesIO();d.save(buf);return buf.getvalue()

def artifact(roots,a):
    root,rel=a.get("root"),a.get("path","");p=core.resolve(roots,root,rel,create=True)
    if p.exists():raise ValueError("Výstup už existuje; zvoľte nový názov.")
    title=string(a.get("title","Pracovný dokument"),300)
    ext=p.suffix.lower();meta={}
    if ext==".docx" and "template" in a:
        payload=template_doc(roots,a);preview=json.dumps(a["fields"],ensure_ascii=False,indent=2)
    elif ext in (".docx",".pdf",".pptx"):
        sec=sections(a);payload={".docx":make_docx,".pdf":make_pdf,".pptx":make_pptx}[ext](title,sec)
        preview=json.dumps(sec,ensure_ascii=False,indent=2)
    elif ext in (".xlsx",".png"):
        if "source" in a:
            result=aggregate(roots,a);data=result.pop("rows");meta=result
        else:data=rows(a.get("rows"))
        payload=make_xlsx(title,data,a.get("chart"),meta) if ext==".xlsx" else make_png(title,data,a.get("chart","column"))
        preview=("Vypočítané zo zdroja: "+json.dumps(meta,ensure_ascii=False)+"\n" if meta else "Údaje dodané v požiadavke / návrhu AI; overte ich.\n")+json.dumps(data,ensure_ascii=False,indent=2)
    else:raise ValueError("Podporované výstupy: DOCX, XLSX, PDF, PPTX, PNG.")
    if len(payload)>core.MAX_FILE:raise ValueError("Výstup je príliš veľký.")
    if len(preview)>150000:raise ValueError("Návrh je príliš rozsiahly na kontrolu; rozdeľte výstup.")
    return {"root":root,"path":rel,"absolute":str(p),"old":None,"bytes":payload,"preview":"NOVÝ VÝSTUP: "+title+"\n\n"+preview}
