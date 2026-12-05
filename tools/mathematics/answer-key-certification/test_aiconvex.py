import json
from pathlib import Path
import subprocess
import unittest

from refs.choice_pass_geo_a import aiconvex, _CONVENTION
from refs.choice_pass_util import Ambiguous, Defect


class DomainTest(unittest.TestCase):
    def test_rendered_domain(self):
        root = Path(__file__).resolve().parents[3]
        export = """
        import families from '../packages/learning/src/families.ts';
        const {pool, problemOf, FAMILIES} = families, rows = [];
        const d = FAMILIES.get('aiconvex');
        for (let c = 0; c <= 1; c++) for (let t = 0; t < 3; t++) for (let s = 0; s < 40; s++) {
          const params = [c,t,s], id = 'gen:aiconvex:' + params, q = problemOf(id);
          // Duplicate parameter combinations have no released question; render them from the same definition.
          rows.push({id, prompt:q?.prompt ?? d.prompt(params), figure:q?.figure ?? d.figure(params), opts:q?.options ?? d.choices(params),
                     answer:q?.answer ?? 'ABCD'[d.solve(params).answer]});
        }
        console.log(JSON.stringify([rows, pool('aiconvex').items.map(q => q.id)]));
        """
        rows, released = json.loads(subprocess.check_output(
            ['node', '--import', 'tsx', '--input-type=module', '-e', export], cwd=root / 'frontend'))
        self.assertEqual(len(set(released)), 229)
        self.assertEqual(len(rows), 240)
        historical = json.loads((Path(__file__).parent / 'data/discrepancy-register.json').read_text())
        held = {qid for r in historical if r['family'] == 'aiconvex' for qid in r['questionIds']}
        self.assertEqual(len(set(held)), 70)
        self.assertTrue(set(held) <= set(released))
        for q in rows:
            with self.subTest(id=q['id']):
                flags = aiconvex(q, q['opts'])
                self.assertEqual(flags, [letter == q['answer'] for letter in 'ABC'])
                self.assertFalse(flags[('ABCD'.index(q['answer']) + 1) % 3])
                if q['id'] in held:
                    old = q['prompt'].replace(_CONVENTION + ' ', '')
                    self.assertIsInstance(aiconvex({**q, 'prompt': old}, q['opts']), Ambiguous)
        q = rows[0]
        self.assertIsInstance(aiconvex(q, [q['opts'][0]] * 3), Defect)
        import re
        invalid = re.sub(r'∠A = \d+°', '∠A = 0°', q['prompt'])
        self.assertIsInstance(aiconvex({**q, 'prompt': invalid}, q['opts']), Defect)


if __name__ == '__main__':
    unittest.main()
