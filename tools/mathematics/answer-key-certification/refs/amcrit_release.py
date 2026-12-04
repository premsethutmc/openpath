"""Expose the geometry judge to the release ledger's recertification runner."""
import kit
from .choice_pass_geo_b import amcrit
from .choice_pass_util import Ambiguous, Defect, JUDGES, Unsupported


@kit.ref('amcrit', JUDGES['amcrit']['method'])
def congruence_rule(q):
    result = amcrit(q, q.get('choices', []))
    if isinstance(result, Ambiguous):
        return kit.Ambiguous(result.reason)
    if isinstance(result, (Defect, Unsupported)):
        return kit.Unsupported(result.reason)
    if sum(result) != 1:
        return kit.Unsupported('expected exactly one applicable option')
    return kit.Expect('ABCD'[result.index(True)])
