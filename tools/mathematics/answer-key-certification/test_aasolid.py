import json
from pathlib import Path
import subprocess
import unittest

from kit import Ambiguous, Expect, Unsupported, compare
from refs.geometry_coordinate_9 import aasolid, solid_count


class SolidTest(unittest.TestCase):
    def test_rendered_shapes_and_counts(self):
        root = Path(__file__).resolve().parents[3]
        script = """
          import families from '../packages/learning/src/families.ts';
          const {pool, problemOf, FAMILIES} = families, d = FAMILIES.get('aasolid'), rows = [];
          for (let t = 0; t < 5; t++) for (let s = 0; s < 80; s++) {
            const p = [t,s], id = 'gen:aasolid:' + p.join(','), q = problemOf(id);
            const w = problemOf(id + ':w'), mc = problemOf(id + ':mc');
            rows.push({id, prompt:q?.prompt ?? d.prompt(p), answer:q?.answer ?? String(d.solve(p).answer),
                       figure:q?.figure ?? d.figure(p), word:w?.prompt ?? d.word(p),
                       mc:mc && {prompt:mc.prompt, options:mc.options, key:mc.answer}});
          }
          console.log(JSON.stringify([pool('aasolid').items.map(q => q.id), rows]));
        """
        released, rows = json.loads(subprocess.check_output(
            ['node', '--import', 'tsx', '--input-type=module', '-e', script], cwd=root / 'frontend'))
        self.assertEqual(len(set(released)), 300)
        self.assertEqual(len(rows), 400)
        audit = json.loads((Path(__file__).parent / 'data/discrepancy-register.json').read_text())
        held = {qid for r in audit if r['family'] == 'aasolid' for qid in r['questionIds']}
        self.assertEqual(len(held), 64)
        self.assertTrue(held <= set(released))
        for q in rows:
            with self.subTest(id=q['id']):
                result = aasolid(q)
                self.assertIsInstance(result, Expect)
                self.assertEqual(result.text, q['answer'])
                self.assertEqual(solid_count(q['word']).text, result.text)
                wrong = {**q, 'type': 'integer', 'answer': str(int(result.text) + 1)}
                self.assertEqual(compare(wrong, result)[0], 'mismatch')
                if q['mc']:
                    mc = q['mc']
                    self.assertEqual(mc['options']['ABCD'.index(mc['key'])], result.text)
                    for bad in [mc['options'][1], '-1']:
                        changed = {**mc, 'options': [bad, *mc['options'][1:]]}
                        self.assertIsInstance(aasolid({**q, 'mc': changed}), Unsupported)
                if q['id'] in held:
                    for p in [q['prompt'], q['word'], q['mc']['prompt']]:
                        old = p.replace('a round tin of oil with two flat circle ends', 'a tin of oil')
                        old = old.replace('a long rectangular pencil box', 'a pencil box')
                        self.assertIsInstance(solid_count(old), Ambiguous)


if __name__ == '__main__':
    unittest.main()
