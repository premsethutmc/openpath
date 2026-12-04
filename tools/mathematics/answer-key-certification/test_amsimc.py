import json
from pathlib import Path
import subprocess
import unittest

from refs.choice_pass_geo_b import amsimc, _ssa_count
from refs.choice_pass_util import Ambiguous, Defect


class DomainTest(unittest.TestCase):
    def test_rendered_domain(self):
        root = Path(__file__).resolve().parents[3]
        export = """
        import families from '../packages/learning/src/families.ts';
        const {pool, problemOf, FAMILIES} = families, rows = [];
        const d = FAMILIES.get('amsimc');
        for (let c = 0; c <= 4; c++) for (let t = 0; t < 12; t++) for (let s = 0; s < 6; s++) {
          const params = [c,t,s], id = 'gen:amsimc:' + params, q = problemOf(id);
          // Duplicate parameter combinations have no released question; render them from the same definition.
          rows.push({id, prompt:q?.prompt ?? d.prompt(params), opts:q?.options ?? d.choices(params),
                     answer:q?.answer ?? 'ABCD'[d.solve(params).answer]});
        }
        console.log(JSON.stringify([rows, pool('amsimc').items.map(q => q.id)]));
        """
        rows, released = json.loads(subprocess.check_output(
            ['node', '--import', 'tsx', '--input-type=module', '-e', export], cwd=root / 'frontend'))
        self.assertEqual(len(set(released)), 336)
        self.assertEqual(len(rows), 360)
        historical = json.loads((Path(__file__).parent / 'data/discrepancy-register.json').read_text())
        held, = [r['questionIds'] for r in historical if r['family'] == 'amsimc']
        self.assertEqual(len(set(held)), 72)
        self.assertTrue(set(held) <= set(released))
        for q in rows:
            with self.subTest(id=q['id']):
                flags = amsimc({'prompt': q['prompt']}, q['opts'])
                self.assertEqual(flags, [letter == q['answer'] for letter in 'ABCD'])
                self.assertFalse(flags[('ABCD'.index(q['answer']) + 1) % 4])
                if q['id'] in held:
                    old = q['prompt'].split('. Using only')[0] + '. Which statement is true?'
                    self.assertIsInstance(amsimc({'prompt': old}, q['opts']), Ambiguous)
        side = next(q for q in rows if ' cm' in q['prompt'])
        self.assertIsInstance(amsimc(side, side['opts'][:3] + [side['opts'][0]]), Defect)
        import re
        invalid = re.sub(r'= \d+ cm', '= 0 cm', side['prompt'], count=1)
        self.assertIsInstance(amsimc({'prompt': invalid}, side['opts']), Defect)

    def test_ssa_solution_counts(self):
        for opposite, count in [(4, 0), (5, 1), (6, 2), (10, 1), (11, 1)]:
            self.assertEqual(_ssa_count(10, opposite, 30), count)
        self.assertEqual(_ssa_count(10, 10, 90), 0)
        self.assertEqual(_ssa_count(10, 11, 120), 1)


if __name__ == '__main__':
    unittest.main()
