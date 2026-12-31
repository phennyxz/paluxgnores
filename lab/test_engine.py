import tempfile
import json
import time
import unittest
from pathlib import Path
from engine import Run, Demo, ROLES

class Spy(Demo):
    def __init__(self):
        self.calls=[]
    def call(self,role,messages,max_tokens):
        self.calls.append((role, list(messages)))
        result=super().call(role,messages,max_tokens)
        result["text"]=json.dumps({"message":role+"_"+str(len(self.calls)), "public_summary":"PUBLIC_SUMMARY_SECRET_"+role}) if role in ("Q","D") else "AUDIT_SECRET_"+role
        result["usage"]={"total_tokens":7}
        return result

class Tests(unittest.TestCase):
    def make(self,provider=None,**kw):
        temp=tempfile.TemporaryDirectory(); self.addCleanup(temp.cleanup)
        return Run(Path(temp.name)/"run",{"SPEC.md":"DOC"},"SECRET_BRIEF",provider or Spy(),**kw)
    def wait(self,r):
        r.thread.join(5)
        self.assertFalse(r.thread.is_alive())
    def test_route_and_isolation(self):
        p=Spy(); r=self.make(p,rounds=2)
        r.start(); self.wait(r)
        self.assertEqual(r.state["status"],"finished")
        self.assertEqual([c[0] for c in p.calls],list("QGDGC")*2)
        self.assertEqual(r.state["tokens"],70)
        for role,messages in p.calls:
            combined=str(messages)
            if role in ("D","G"): self.assertNotIn("SECRET_BRIEF",combined)
            if role in ("Q","D"): self.assertNotIn("AUDIT_SECRET",combined)
            if role in ("Q","D","G"): self.assertNotIn("PUBLIC_SUMMARY_SECRET",combined)
            if role == "C": self.assertIn("PUBLIC_SUMMARY_SECRET",combined)
        self.assertEqual(p.calls[1][1][-1]["content"],"Q_1")
        self.assertEqual(p.calls[2][1][-1]["content"],"Q_1")
        self.assertEqual(p.calls[3][1][-1]["content"],"D_3")
        self.assertEqual(p.calls[5][1][-1]["content"],"D_3")
    def test_step_and_resume(self):
        r=self.make(rounds=2);r.start(one_round=True);self.wait(r)
        self.assertEqual(r.state["status"],"paused")
        self.assertEqual(r.state["round"],1)
        r.inject("D","INTERVENTION")
        r.start();self.wait(r)
        self.assertEqual(r.state["round"],2)
        self.assertTrue((r.directory/"interventions.jsonl").exists())
    def test_budget(self):
        r=self.make(max_calls=2);r.start();self.wait(r)
        self.assertEqual(r.state["calls"],2)
        self.assertEqual(r.state["status"],"finished")
    def test_seed(self):
        p=Spy();r=self.make(p,rounds=1,seed="EXACT SEED")
        r.start();self.wait(r)
        self.assertEqual([x[0] for x in p.calls],list("GDGC"))
        self.assertEqual(p.calls[1][1][-1]["content"],"EXACT SEED")
    def test_echo(self):
        r=self.make(Demo(),rounds=5,repeat_limit=1);r.start();self.wait(r)
        self.assertEqual(r.state["status"],"paused")
        self.assertEqual(r.state["round"],2)
    def test_artifact_extraction(self):
        class Code(Spy):
            def call(self,role,messages,max_tokens):
                result=super().call(role,messages,max_tokens)
                if role=="D": result["text"]=json.dumps({"message":"```html ../../unsafe.html\n<h1>demo</h1>\n```","public_summary":"summary"})
                return result
        r=self.make(Code(),rounds=1);r.start();self.wait(r)
        e=next(e for e in r.state["events"] if e["role"]=="D")
        self.assertEqual(len(e["artifacts"]),1)
        name=e["artifacts"][0]["name"]
        self.assertNotIn("..",name)
        self.assertEqual((r.directory/"artifacts"/name).read_text(),"<h1>demo</h1>\n")
    def test_malformed_message_is_not_routed(self):
        class Bad(Spy):
            def call(self,role,messages,max_tokens):
                result=super().call(role,messages,max_tokens)
                if role=="Q": result["text"]="plaintext with visible analysis"
                return result
        p=Bad();r=self.make(p);r.start();self.wait(r)
        self.assertEqual(r.state["status"],"error")
        self.assertEqual(r.state["events"],[])
        self.assertEqual(len(p.calls),1)
        self.assertTrue((r.directory/"rejected.jsonl").exists())
    def test_failed_call_preserves_history(self):
        class F(Spy):
            def call(self,role,messages,max_tokens):
                if role=="D": raise RuntimeError("FAIL")
                return super().call(role,messages,max_tokens)
        r=self.make(F());r.start();self.wait(r)
        self.assertEqual(r.state["status"],"error")
        self.assertEqual(len(r.hist["D"]),1)
        self.assertEqual(r.state["calls"],3)

if __name__=="__main__": unittest.main()
