import tempfile,unittest,io
from pathlib import Path
import jarvis_agent as core
import jarvis_office as office
import jarvis_knowledge as knowledge
class Workstation(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(dir=str(Path.cwd()));self.root=Path(self.temp.name)/"work";self.root.mkdir();self.roots=[str(self.root)];self.old=core.DATA;core.DATA=Path(self.temp.name)/"index"
    def tearDown(self):
        core.DATA=self.old;self.temp.cleanup()
    def test_artifacts(self):
        for ext in ("docx","xlsx","pptx","png"):
            a={"root":1,"path":"report."+ext,"title":"Kontrola BOZP","sections":[{"heading":"Zistenia","text":"Pracovisko","table":[["A","B"],["x","y"]]}],"rows":[["Oblasť","Počet"],["A",2]],"chart":"column"}
            p=office.artifact(self.roots,a)
            self.assertFalse((self.root/a["path"]).exists())
            core.apply(self.roots,p)
            b=(self.root/a["path"]).read_bytes()
            self.assertTrue(b.startswith(b"\x89PNG") if ext=="png" else b.startswith(b"PK"))
            with self.assertRaises(ValueError):office.artifact(self.roots,a)
    def test_pdf(self):
        try:office.font_path()
        except ValueError:self.skipTest("Lokálny Unicode font nie je dostupný")
        p=office.artifact(self.roots,{"root":1,"path":"kontrola.pdf","title":"Požiarna ochrana","sections":[{"heading":"Úvod","text":"Skúška slovenčiny: ľščťžýáíé."}]})
        self.assertTrue(p["bytes"].startswith(b"%PDF"))
        self.assertFalse((self.root/"kontrola.pdf").exists())
    def test_aggregate(self):
        (self.root/"data.csv").write_text("Oblast;Pocet\nA;2\nA;3\nB;4\n",encoding="utf-8")
        a={"source":{"root":1,"path":"data.csv","delimiter":";"},"group":"Oblast","value":"Pocet","op":"sum"}
        self.assertEqual(office.aggregate(self.roots,a)["rows"][1:], [["A",5.0],["B",4.0]])
    def test_index(self):
        p=self.root/"audit.txt";p.write_text("Kontrola požiarnej ochrany",encoding="utf-8")
        self.assertEqual(knowledge.build(self.roots)["indexed"],1)
        self.assertEqual(knowledge.search(self.roots,"poziarnej")[0]["path"],"audit.txt")
        p.write_text("novy obsah",encoding="utf-8")
        self.assertEqual(knowledge.search(self.roots,"poziarnej"),[])
        knowledge.purge([])
        self.assertEqual(knowledge.search([],"ochrany"),[])
if __name__=="__main__":unittest.main()
