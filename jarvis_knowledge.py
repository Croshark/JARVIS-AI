"""Persistent local SQLite FTS5 index, limited to explicitly approved roots."""
import os,re,sqlite3,time
from pathlib import Path
import jarvis_agent as core

def db():
    core.DATA.mkdir(parents=True,exist_ok=True)
    c=sqlite3.connect(core.DATA/"knowledge.sqlite3")
    c.execute("CREATE TABLE IF NOT EXISTS files (root TEXT,path TEXT,mtime INTEGER,size INTEGER, PRIMARY KEY(root,path))")
    c.execute("CREATE VIRTUAL TABLE IF NOT EXISTS chunks USING fts5(root UNINDEXED,path UNINDEXED,part UNINDEXED,body, tokenize='unicode61 remove_diacritics 2')")
    return c

def purge(roots):
    keep={str(core.root_path(r)) for r in roots}
    c=db()
    try:
        for (root,) in c.execute("SELECT DISTINCT root FROM files").fetchall():
            if root not in keep:
                c.execute("DELETE FROM chunks WHERE root=?",(root,));c.execute("DELETE FROM files WHERE root=?",(root,))
        c.commit()
    finally:c.close()

def build(roots,log=lambda s:None):
    c=db();added=skipped=unchanged=0;limit=False
    try:
        for i,r in enumerate(roots,1):
            base=core.resolve(roots,i);seen=set();count=0;complete=True
            deadline=time.monotonic()+120
            for directory,sub,files in os.walk(base,followlinks=False):
                allowed=[]
                for name in sub:
                    try:
                        if core.safe_part(name) and not core.linked(Path(directory)/name):allowed.append(name)
                    except OSError:pass
                sub[:]=allowed
                for name in files:
                    count+=1
                    if count>5000 or time.monotonic()>deadline:complete=False;limit=True;break
                    if not core.safe_part(name):continue
                    p=Path(directory)/name;rel=p.relative_to(base).as_posix()
                    if p.suffix.lower() not in core.READABLE:continue
                    try:
                        p=core.resolve(roots,i,rel);s=p.stat()
                        if s.st_size>5*1024*1024:skipped+=1;continue
                        seen.add(rel)
                        old=c.execute("SELECT mtime,size FROM files WHERE root=? AND path=?",(str(base),rel)).fetchone()
                        if old==(s.st_mtime_ns,s.st_size):unchanged+=1;continue
                        text=core.read_content(p,60000)
                        c.execute("DELETE FROM chunks WHERE root=? AND path=?",(str(base),rel))
                        for part,start in enumerate(range(0,len(text),1600)):
                            c.execute("INSERT INTO chunks VALUES(?,?,?,?)",(str(base),rel,part, text[start:start+1800]))
                        c.execute("INSERT OR REPLACE INTO files VALUES(?,?,?,?)",(str(base),rel,s.st_mtime_ns,s.st_size));added+=1
                        if added%20==0:c.commit();log(f"Index: {added} aktualizovaných")
                    except Exception:skipped+=1
                if not complete or time.monotonic()>deadline:limit=True;complete=False;break
            if complete:
                for (rel,) in c.execute("SELECT path FROM files WHERE root=?",(str(base),)).fetchall():
                    if rel not in seen:
                        c.execute("DELETE FROM files WHERE root=? AND path=?",(str(base),rel));c.execute("DELETE FROM chunks WHERE root=? AND path=?",(str(base),rel))
            c.commit()
    finally:c.close()
    return {"indexed":added,"unchanged":unchanged,"skipped":skipped,"limited":limit}

def search(roots,query):
    if not isinstance(query,str):raise ValueError("Neplatná otázka.")
    words=re.findall(r"[^\W_]+",query,re.UNICODE)[:12]
    if not words:return []
    match=" OR ".join('"'+w+'"' for w in words)
    mapping={str(core.root_path(r)):i+1 for i,r in enumerate(roots)}
    c=db();out=[]
    try:
        for root,rel,part,body,mtime,size in c.execute("SELECT chunks.root,chunks.path,part,body,files.mtime,files.size FROM chunks JOIN files ON chunks.root=files.root AND chunks.path=files.path WHERE chunks MATCH ? ORDER BY bm25(chunks) LIMIT 60",(match,)):
            if root not in mapping:continue
            try:
                p=core.resolve(roots,mapping[root],rel);s=p.stat()
                if (s.st_mtime_ns,s.st_size)!=(mtime,size):continue
            except (OSError,ValueError):continue
            out.append({"root":mapping[root],"path":rel,"part":part,"excerpt":body[:1800]})
            if len(out)>=5:break
        return out
    finally:c.close()
