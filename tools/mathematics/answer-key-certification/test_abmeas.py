"""Exercise every parameter tuple, the historical holds, and malformed pupil-facing rulers."""
import json
from pathlib import Path
import subprocess
import unittest

from kit import Ambiguous, Expect, Unsupported, compare
from refs.measurement_1 import abmeas


class MeasurementTest(unittest.TestCase):
    def test_rendered_domain(self):
        root = Path(__file__).resolve().parents[3]
        js = """
          import f from '../packages/learning/src/families.ts';
          const d = f.FAMILIES.get('abmeas'), rows = [];
          for (let k=0;k<=2;k++) for(let a=0;a<=14;a++) for(let b=0;b<=20;b++){
            const id = 'gen:abmeas:'+ [k,a,b].join(','), q=f.problemOf(id);
            const valid=k===0 ? b<=10 && b-a>=2 : k===1 ? a<=8 && b-a>=3 && (a%4!==0 || b%4!==0) : a>=3 && b>=1 && b<=9;
            if (!!q!==valid) throw Error(id);
            if (!q) {rows.push(null); continue;}
            const mc=f.problemOf(id+':mc');
            rows.push({id,prompt:q.prompt,answer:q.answer,type:q.type,figure:q.figure,
              mc:{prompt:mc.prompt,options:mc.options,key:mc.answer},word:f.problemOf(id+':w').prompt});
          }
          console.log(JSON.stringify(rows));
        """
        rows = json.loads(subprocess.check_output(['node','--import','tsx','--input-type=module','-e',js],cwd=root/'frontend'))
        self.assertEqual(len(rows), 945)
        historical = json.loads((Path(__file__).parent/'data/discrepancy-register.json').read_text())
        held = {i for entry in historical if entry['family']=='abmeas' for i in entry['questionIds']}
        checked = set()
        for q in filter(None, rows):
            for prompt in (q['prompt'], q['word']):
                result = abmeas({'prompt':prompt,'figure':q['figure']})
                self.assertIsInstance(result, Expect, q['id'])
                self.assertEqual(result.text, q['answer'])
            result = abmeas(q)
            self.assertIsInstance(result, Expect)
            opts = q['mc']['options']
            self.assertEqual(opts['ABCD'.index(q['mc']['key'])], result.text)
            self.assertEqual(compare({**q,'answer':'-1'}, result)[0], 'mismatch')
            self.assertIsInstance(abmeas({**q,'mc':{**q['mc'],'options':[opts[1],*opts[1:]]}}), Unsupported)
            if q['id'] in held:
                for prompt in (q['prompt'], q['mc']['prompt'], q['word']):
                    old = prompt.replace('The ruler numbers are in centimetres. Each small space is one millimetre.', 'The ruler is marked in millimetres.')
                    self.assertIsInstance(abmeas({'prompt':old,'figure':q['figure']}), Ambiguous)
                self.assertIsInstance(abmeas({**q,'figure':{**q['figure'],'marks':[-1]}}), Unsupported)
                checked.add(q['id'])
        self.assertEqual(checked,held)
        self.assertEqual(len(held),108)


if __name__ == '__main__':
    unittest.main()
