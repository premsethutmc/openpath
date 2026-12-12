"""New policy metadata round-trips; historical teaching and malformed policy are distinct."""
from .test_learning import LearningBase

class MethodAlignmentRecords(LearningBase):
    def test_new_legacy_and_invalid_policy(self):
        args = dict(competency='MATH.calculus.derivatives', strategy='expand_cancel', rule='procedural')
        self.assertEqual(self.save(self.rec('teach', **args)).status_code, 201)
        policy = 'method-alignment@1:' + 'a' * 64
        self.assertEqual(self.save(self.rec('teach', methodAlignment=policy, **args)).status_code, 201)
        self.assertEqual(self.records()[-1]['methodAlignment'], policy)
        self.assertNotIn('methodAlignment', self.records()[-2])
        for value in ['approved', 'method-alignment@2:' + 'a' * 64, {'approved': True}]:
            self.assertEqual(self.save(self.rec('teach', methodAlignment=value, **args)).status_code, 400)


class ExplanationUsageRecords(LearningBase):
    """usage@1: a teach record may name the exact explanation revision it showed, and only its own lesson."""
    def test_exact_revision_round_trips_and_mismatch_is_refused(self):
        args = dict(competency='MATH.calculus.derivatives', strategy='expand_cancel', rule='procedural')
        own = 'MATH.calculus.derivatives#expand_cancel@sha256:' + 'b' * 64
        self.assertEqual(self.save(self.rec('teach', explanation=own, **args)).status_code, 201)
        self.assertEqual(self.records()[-1]['explanation'], own)
        for value in ['MATH.calculus.derivatives#other@sha256:' + 'b' * 64, 'MATH.calculus.derivatives#expand_cancel@sha256:xyz',
                      'MATH.calculus.derivatives#expand_cancel', {'id': own}]:
            self.assertEqual(self.save(self.rec('teach', explanation=value, **args)).status_code, 400)
