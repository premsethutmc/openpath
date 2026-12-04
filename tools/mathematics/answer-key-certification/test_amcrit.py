"""Check the independent judge on rendered questions and mutated student-visible facts."""
import json
from pathlib import Path
import subprocess
import unittest

from refs.choice_pass_geo_b import amcrit
from refs.choice_pass_util import Ambiguous, Defect

ROOT = Path(__file__).resolve().parents[3]
RESTRICTION = ' using only the stated facts, without deriving any additional facts'


class CongruenceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Pass the judge only what the learner sees. Compare to the key afterwards.
        export = """
          import families from '../packages/learning/src/families.ts';
          const {problemOf, pool} = families;
          const rows = [];
          for (let c = 0; c < 6; c++) for (let l = 3; l <= 12; l++) for (let s = 0; s < 12; s++) {
            const {id, prompt, options, answer} = problemOf('gen:amcrit:' + [c,l,s].join(','));
            rows.push({id, prompt, options, answer});
          }
          console.log(JSON.stringify([pool('amcrit').items.map(q => q.id), rows]));
        """
        released, rows = json.loads(subprocess.check_output(
            ['node', '--import', 'tsx', '--input-type=module', '-e', export], cwd=ROOT / 'frontend'))
        cls.released = set(released)
        cls.rows = {q['id']: q for q in rows}

    def test_domain_and_release(self):
        self.assertEqual(len(self.rows), 720)
        self.assertEqual(len(self.released), 300)
        self.assertTrue(self.released <= self.rows.keys())
        for q in self.rows.values():
            with self.subTest(id=q['id']):
                self.assertTrue(q['prompt'].endswith(RESTRICTION + '?'))
                flags = amcrit({'prompt': q['prompt']}, q['options'])
                self.assertEqual(flags, [letter == q['answer'] for letter in 'ABCD'])

    def test_historical_holds(self):
        audit = json.loads((Path(__file__).parent / 'data/discrepancy-register.json').read_text())
        ids, = [row['questionIds'] for row in audit if row['family'] == 'amcrit']
        self.assertEqual(len(set(ids)), 100)
        self.assertTrue(set(ids) <= self.released)
        rules = set()
        for id_ in ids:
            q = self.rows[id_]
            with self.subTest(id=id_):
                self.assertTrue({'ASA', 'AAS'} <= set(q['options']))
                flags = amcrit({'prompt': q['prompt']}, q['options'])
                self.assertEqual(flags, [letter == q['answer'] for letter in 'ABCD'])
                rules.add(q['options'][flags.index(True)])
                old = q['prompt'].replace(RESTRICTION, '')
                self.assertIsInstance(amcrit({'prompt': old}, q['options']), Ambiguous)
        self.assertEqual(rules, {'ASA', 'AAS'})

    def test_mutations(self):
        q = self.rows['gen:amcrit:0,3,0']
        opts = q['options']
        flags = amcrit({'prompt': q['prompt']}, opts)
        self.assertFalse(flags[('ABCD'.index(q['answer']) + 1) % 4])
        self.assertIsInstance(amcrit(q, opts[:3] + [opts[1]]), Defect)
        for before, after in [('3 cm', '0 cm'), ('5 cm', '7 cm'), ('AB = PQ', 'AB = PR')]:
            with self.subTest(after=after):
                prompt = q['prompt'].replace(before, after)
                self.assertNotEqual(prompt, q['prompt'])
                self.assertIsInstance(amcrit({'prompt': prompt}, opts), Defect)


if __name__ == '__main__':
    unittest.main()
