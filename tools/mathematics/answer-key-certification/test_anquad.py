import json
from pathlib import Path
import subprocess
import unittest

from kit import Ambiguous, Expect, compare
from refs.sets_reasoning_c import anquad


class DomainTest(unittest.TestCase):
    def test_rendered_domain(self):
        root = Path(__file__).resolve().parents[3]
        export = """
        import families from '../packages/learning/src/families.ts';
        const {pool, problemOf, FAMILIES} = families, rows = [];
        for (let w = 2; w <= 30; w++) for (let d = 1; d <= 15; d++) {
          const id = 'gen:anquad:' + [w, d];
          const q = problemOf(id), word = problemOf(id + ':w');
          rows.push({id, prompt:q.prompt, answer:q.answer, word:word.prompt, wordKey:word.answer});
        }
        console.log(JSON.stringify([rows, pool('anquad').items.map(q => q.id)]));
        """
        rows, released = json.loads(subprocess.check_output(
            ['node', '--import', 'tsx', '--input-type=module', '-e', export], cwd=root / 'frontend'))
        self.assertEqual(len(set(released)), 300)
        self.assertEqual(len(rows), 435)
        for q in rows:
            with self.subTest(id=q['id']):
                for prompt, key in [(q['prompt'], q['answer']), (q['word'], q['wordKey'])]:
                    result = anquad({'prompt': prompt})
                    self.assertIsInstance(result, Expect)
                    self.assertEqual(result.text, key)
                self.assertIn('How wide is the glass, in cm?', q['word'])
                old = q['word'].replace('A rectangular pane of glass', 'A photo frame').replace(
                    'longer', 'taller').replace('its area', 'the area of the glass').replace(
                    'How wide is the glass', 'How wide is the frame')
                self.assertIsInstance(anquad({'prompt': old}), Ambiguous)
                difference = int(q['word'].split(' is ')[1].split()[0])
                for wrong in [int(key) + 1, -(int(key) + difference)]:
                    status, _ = compare({'type': 'integer', 'prompt': q['word'], 'answer': str(wrong)}, result)
                    self.assertEqual(status, 'mismatch')


if __name__ == '__main__':
    unittest.main()
