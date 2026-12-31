import tempfile
import json
import threading
import time
import unittest
from pathlib import Path
from engine import Run, Demo, split_communication
from browser_bridge import Bridge, BrowserProvider, NotSentError, validate_urls

URLS={"Q":"https://chat.qwen.ai/c/one","D":"https://chat.deepseek.com/a/chat/s/two","G":"https://gemini.google.com/app/three","C":"https://chatgpt.com/c/four"}

class FakeBridge:
    def __init__(self): self.calls=[]
    def call(self,role,url,text,purpose):
        self.calls.append((role,url,text,purpose))
        if purpose=="setup": return "PRONTO"
        if role in ("Q","D"): return json.dumps({"message":role+str(len(self.calls)),"public_summary":"RESUMO_"+role})
        return "AUDITORIA_"+role

class TestBrowser(unittest.TestCase):
    def test_url_binding(self):
        self.assertEqual(validate_urls(URLS),URLS)
        for invalid in ("https://chatgpt.com.evil.test/c/foo","http://chat.deepseek.com/c/foo","https://user:pass@chat.deepseek.com/s/foo","https://chat.deepseek.com/"):
            with self.assertRaises(ValueError): validate_urls({**URLS,"D":invalid})
    def test_queue_no_double_claim(self):
        b=Bridge(timeout=2);b.poll();results=[]
        t=threading.Thread(target=lambda:results.append(b.call("Q",URLS["Q"],"texto","turn")))
        t.start()
        for _ in range(100):
            task=b.poll()
            if task: break
            time.sleep(.01)
        self.assertEqual(task["text"],"texto")
        self.assertFalse(b.claim("invalid"))
        self.assertTrue(b.claim(task["id"]))
        self.assertFalse(b.claim(task["id"]))
        self.assertIsNone(b.poll())
        self.assertTrue(b.complete(task["id"],"retorno"))
        t.join(3)
        self.assertEqual(results,["retorno"])
    def test_browser_routing_and_restoration(self):
        fake=FakeBridge()
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"run"
            p=BrowserProvider(fake,URLS)
            r=Run(path,{"SPEC.md":"DOC"},"PRIVATE_BRIEF",p,mode="browser",rounds=2,metadata={"urls":URLS},resume_input="PREVIOUS_D")
            r.start(one_round=True);r.thread.join(4)
            self.assertEqual(r.state["round"],1)
            self.assertEqual(r.state["status"],"paused")
            setup=[x for x in fake.calls if x[3]=="setup"]
            self.assertEqual(len(setup),4)
            for role,_,text,_ in setup:
                if role in ("D","G"): self.assertNotIn("PRIVATE_BRIEF",text)
            turns=[x for x in fake.calls if x[3]=="turn"]
            self.assertEqual([x[0] for x in turns],list("QGDGC"))
            self.assertEqual(turns[0][2],"PREVIOUS_D")
            self.assertEqual(turns[1][2],turns[2][2])
            self.assertEqual(turns[3][2],r.last("D"))
            self.assertNotIn("RESUMO",turns[1][2])
            self.assertNotIn("RESUMO",turns[2][2])
            self.assertIn("RESUMO_Q",turns[4][2])
            restored=Run.restore(path,BrowserProvider(fake,URLS))
            restored.start();restored.thread.join(4)
            self.assertEqual(restored.state["round"],2)
            self.assertEqual(restored.state["status"],"finished")
            self.assertEqual(len([x for x in fake.calls if x[3]=="setup"]),4)
    def test_interrupted_call_needs_operator(self):
        class Fail(FakeBridge):
            def call(self,role,url,text,purpose):
                if purpose=="turn": raise RuntimeError("timeout")
                return "PRONTO"
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"run"
            r=Run(path,{},"brief",BrowserProvider(Fail(),URLS),mode="browser",rounds=1)
            r.start();r.thread.join(4)
            self.assertEqual(r.state["status"],"uncertain")
            restored=Run.restore(path,BrowserProvider(FakeBridge(),URLS))
            self.assertEqual(restored.state["status"],"uncertain")
            with self.assertRaises(ValueError): restored.start()
            restored.recover_result(json.dumps({"message":"RECOVERED","public_summary":"safe"}))
            self.assertEqual(restored.state["stage"],1)
            self.assertEqual(restored.last("Q"),"RECOVERED")
            restored.start();restored.thread.join(4)
            self.assertEqual(restored.state["status"],"finished")
    def test_preclick_failure_resumes_without_repeating_qwen(self):
        class FailOnce(FakeBridge):
            failed=False
            def call(self,role,url,text,purpose):
                if role=="G" and purpose=="turn" and not self.failed:
                    self.failed=True
                    raise NotSentError("Não enviado: editor inválido")
                return super().call(role,url,text,purpose)
        with tempfile.TemporaryDirectory() as tmp:
            fake=FailOnce()
            r=Run(Path(tmp)/"run",{},"brief",BrowserProvider(fake,URLS),mode="browser",rounds=1)
            r.start();r.thread.join(4)
            self.assertEqual(r.state["status"],"error")
            self.assertIsNone(r.state["pending"])
            self.assertEqual(r.state["stage"],1)
            self.assertIn("Gemini",r.state["reason"])
            self.assertIn("comunicação da rodada",r.state["reason"])
            self.assertEqual(len(r.state["events"]),1)
            r.start();r.thread.join(4)
            self.assertEqual(r.state["status"],"finished")
            self.assertEqual(len([x for x in fake.calls if x[0]=="Q" and x[3]=="turn"]),1)
            self.assertEqual(len([x for x in fake.calls if x[0]=="G" and x[3]=="setup"]),1)

    def test_fenced_json(self):
        r=split_communication({"text":"```json\n{\"message\":\"exato\",\"public_summary\":\"privado do canal\"}\n```"})
        self.assertEqual(r["text"],"exato")
        with self.assertRaises(RuntimeError):
            split_communication({"text":"prefácio\n```json\n{\"message\":\"exato\",\"public_summary\":\"\"}\n```"})
    def test_200_rounds(self):
        with tempfile.TemporaryDirectory() as tmp:
            r=Run(Path(tmp)/"run",{},"brief",Demo(),rounds=200,max_calls=1000,repeat_limit=0)
            r.start();r.thread.join(120)
            self.assertFalse(r.thread.is_alive())
            self.assertEqual(r.state["round"],200)
            self.assertEqual(len(r.state["events"]),1000)
            self.assertEqual(r.state["calls"],1000)

if __name__=="__main__": unittest.main()
