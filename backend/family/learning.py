"""My Learning Year records ("learning_record", in the mathematics stream): shape, ownership and references only.

No estimate, status, mastery or verification is calculated or accepted here; the app derives everything from these
records through the shared engine. The server keeps the time (an event's "at" is the server's), checks every reference
(questions, strategies, goals, curriculum releases by content hash) and refuses a delayed check that is not due.
"""
import json
import os
import re
from datetime import timedelta
from fractions import Fraction
from functools import lru_cache
from pathlib import Path
from django.conf import settings
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from .answer_types import HUMAN, NEW_TYPES
# retired comparison (stage 10): only the migration modes and historical replay use it
from .legacy_grading import MIXED, NUMBER, RATIONAL, _answer_ok, _rational, _unbrace, canonical, right  # noqa: F401
from . import decisions
from .kernel_grader import enabled as grader_enabled, kernel_decision
from .question_status import quarantined
from .learning_families import exposure, generated
from .models import PupilEvent

# calculus-working@1: competencies whose working may run to 100 lines (derivatives, integrals, limits)
LONG_WORKING = re.compile(r'calculus|differentia|integra|limit')

ROOT = 'content/learning'
ACTIVITIES = {'diagnostic', 'probe', 'guided', 'check', 'practice', 'transfer', 'retention', 'original', 'challenge'}
RECORDS = {
    'enrol': {'grade', 'academicYear', 'curriculum'},
    'goal': {'pathway', 'active', 'targetYear'},
    'foundation_pathway': {'policy', 'target', 'active'},
    'curriculum': {'release'},
    # ms (timing@1): about how long the question was on screen, in milliseconds; never part of how the answer counts
    'attempt': {'questionId', 'response', 'activity', 'hints', 'solution', 'competency', 'context', 'working', 'assessment', 'ms'},
    'teach': {'rule', 'strategy', 'competency', 'episode', 'methodAlignment', 'explanation'},
    'skip': {'target'},
    # understanding@1: a finished round of a start-here idea's own questions; what the learner did, never an attempt or mastery
    'understand': {'policy', 'competency', 'concept', 'round', 'asked', 'firstTry'},
    # why-taps@1: a learner opened the reason of a worked step (step -1: all of them); which explanations are needed
    'why': {'policy', 'competency', 'screen', 'step'},
    # own-numbers@1: the learner changed an explanation's numbers to their own ("a=10,b=4"); never an attempt or evidence
    'explore': {'policy', 'competency', 'screen', 'values'},
    'study_session': {'planId', 'revision', 'phase', 'time', 'advice'},
    'topic_session': {'academicYear', 'stage', 'target', 'minutes', 'curriculum'},
}
BASE = {'kind', 'id', 'at', 'learnerId', 'sessionId', 'record'}
# a written answer (proof, construction, explanation) may be long; an educator marks it
WRITTEN_LIMIT = 16000  # a written answer, or a drawing with its note (draw@1; frontend/src/year/SketchPad.tsx)
# the delayed check (status@1 RETENTION_DAYS), less the half-day tolerance the shared engine also allows
# a delayed check: seven full days after independent success (status@1 RETENTION_DAYS; no tolerance on this surface)
RETENTION_DELAY = timedelta(days=7)
# deep-recovery@0 (research, frontend/src/learning/deep-recovery-app.ts): an attempt's context `deep:<original>|<path>@<skill>` names
# the diagnosis path, which is longer than other contexts; only this shape gets the longer limit (every other context: 80).
# A lesson may carry its recovery id `deep:<original>#<time of the original's first saved answer>`. Neither is evidence here.
DEEP_CONTEXT = re.compile(r'deep:[^|#@>\s]{1,120}\|[A-Za-z0-9._\-]{1,80}(?:>[A-Za-z0-9._\-]{1,80}){0,15}@[A-Za-z0-9._\-]{1,80}')
DEEP_CONTEXT_LIMIT = 600
DEEP_EPISODE = re.compile(r'deep:([^|#@>\s]{1,120})#(\d{4}-\d\d-\d\dT[0-9:.]+(?:Z|[+-]\d\d:\d\d))')
INDEPENDENT_MIN = 2
# own-numbers@1: the numbers a learner chose, as name=value pairs ("a=10,b=4"), at most six
OWN_VALUES = re.compile(r'[a-z]\w{0,7}=-?\d{1,6}(?:,[a-z]\w{0,7}=-?\d{1,6}){0,5}')
INDEPENDENT = ACTIVITIES - {'guided', 'probe'}






def _load(name):
    return json.loads((Path(settings.BASE_DIR).parent / ROOT / name).read_text())


@lru_cache
def content():
    modules = _load('modules.v1.json')
    marked = _load('written-modules.v1.json')
    modules = {**modules, 'questions': [*modules['questions'], *marked['questions']], 'modules': [*modules['modules'], *marked['modules']]}
    library = _load('library.v1.json')['modules']
    problems = _load('problems.v1.json')['problems']
    questions = {q['id']: q for q in modules['questions']}
    for p in problems:
        for f in [p['full'], *p['fragments']]:
            questions[f['id']] = {**f, 'competency': f['competencies'][-1], 'role': 'challenge'}
    for t in _load('written.v1.json')['tasks']:
        # written@1: an educator marks it; the answer is the mark "correct" (never the learner's text)
        questions[t['id']] = {**t, 'type': 'written', 'answer': '', 'role': 'written'}
    graph = {c['id'] for c in json.loads((Path(settings.BASE_DIR).parent / 'content/mathematics/curriculum.v1.json').read_text())['competencies']}
    graph |= {c['id'] for c in _load('competency-additions.v1.json')['competencies']}
    expansion = Path(settings.BASE_DIR).parent / ROOT / 'competency-expansion.v1.json'
    if expansion.exists():
        graph |= {c['id'] for c in json.loads(expansion.read_text())['competencies']}
    releases = {(r['id'], r['version']): r['hash'] for r in _load('curricula/index.json')['releases']}
    return {
        'questions': questions,
        # hand-written modules, then modules synthesised from blueprints (library.v1.json); a hand-written one wins
        'modules': {**{m['competency']: m for m in library}, **{m['competency']: m for m in modules['modules']}},
        'goals': {g['id'] for g in _load('goals.v1.json')['goals']},
        'graph': graph,
        'releases': releases,
    }


def hash_of(value):
    """The app's content hash (FNV-1a over the JSON text, by UTF-16 code unit), so a release can be checked here."""
    text = json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    h = 0x811C9DC5
    data = text.encode('utf-16-le')
    for i in range(0, len(data), 2):
        h = ((h ^ (data[i] | data[i + 1] << 8)) * 0x01000193) & 0xFFFFFFFF
    return format(h, '08x')


def server_now(pupil):
    """The server's clock. TEST ONLY: with OPENPATH_TEST_CLOCK_FILE set (never in production), a JSON file
    {pupil id: days} moves the clock forward for a synthetic pupil, so browser tests can reach a delayed check without
    changing any stored record. The browser's clock is moved by the same amount."""
    now = timezone.now()
    path = os.environ.get('OPENPATH_TEST_CLOCK_FILE')
    if path and pupil.display_name.startswith('Synthetic'):
        try:
            days = json.loads(Path(path).read_text()).get(str(pupil.pk), 0)
        except (OSError, ValueError):
            days = 0
        if isinstance(days, (int, float)) and 0 <= days <= 3650:
            now += timedelta(days=days)
    return now











ASSESSMENT_KEYS = {'policy', 'answerCorrect', 'methodExamined', 'derivationVerified', 'firstError', 'clarificationRequired', 'aiFallbackUsed', 'unresolved', 'source'}
ASSESSMENT_SOURCES = {'kernel', 'legacy', 'educator', 'held', 'disagreement', 'parser', 'verifier', 'infrastructure'}
GRADER_SOURCES = {'kernel', 'verifier', 'parser', 'held'}  # decided by the trusted grader (grading/decision.ts): the record carries the verdict


def _assessment_ok(a, q, response=None):
    """assessment@1, SHAPE only. What the client says about its own grading is advisory: it may carry diagnosis text and the
    step offers it showed, but it cannot carry a verdict the server has not made (`_authoritative` overwrites answerCorrect and
    unresolved from the stored answer), and it may not claim a derivation check or AI use."""
    if not isinstance(a, dict) or set(a) != ASSESSMENT_KEYS or a['policy'] != 'assessment@1' or a['source'] not in ASSESSMENT_SOURCES:
        return False
    if any(type(a[k]) is not bool for k in ('methodExamined', 'derivationVerified', 'clarificationRequired', 'aiFallbackUsed', 'unresolved')):
        return False
    if a['derivationVerified'] or a['aiFallbackUsed'] or a['answerCorrect'] not in (True, False, None):
        return False
    fe = a['firstError']
    return fe is None or (isinstance(fe, dict) and set(fe) == {'transition', 'from', 'to', 'kind', 'explanation'} and type(fe['transition']) is int
                          and all(isinstance(fe[k], str) and len(fe[k]) <= 240 for k in ('from', 'to', 'kind', 'explanation')))


def _authoritative(event, q, readable):
    """The server's assessment@1 for one answer (the decision's compatibility view); see _decide."""
    return _decide(event, q)[0]


def _decide(event, q, now=None, mode=None, geometry=False):
    """The server's decision about one answer, and nothing the client claims: (assessment@1 view, grading-decision@1).
    grading-policy@1 (Phase C): the trusted grader runs THE decision (the app's own code) for every known question and its verdict is
    recorded as is. There is no stored-answer fallback (UNIFIED_GRADING_ARCHITECTURE.md §11, D12): the grader not runnable (missing,
    tampered, disabled, timed out, crashed) -> unresolved, source "infrastructure"; a reply refused because the grader's stored answer
    differs from this server's (parity: a contract inconsistency) -> unresolved, source "held". A quarantined question gets no grade;
    written answers stay with the educator. Unresolved is never incorrect, never credited, never an attempt; the answer is kept."""
    a = event.get('assessment')
    if quarantined(event.get('questionId')):
        # question-status@1: no authoritative grade for a quarantined question, whatever the browser sent; the answer is kept
        base = a if a is not None else {'policy': 'assessment@1', 'methodExamined': False, 'derivationVerified': False, 'aiFallbackUsed': False}
        return ({**base, 'answerCorrect': None, 'firstError': None, 'clarificationRequired': False, 'unresolved': True, 'source': 'held'},
                decisions.build(event, failure='quarantined', now=now))
    if q['type'] in HUMAN:
        return (None if a is None else {**a, 'answerCorrect': None, 'unresolved': False, 'firstError': None, 'source': 'educator'},
                decisions.build(event, educator=True, now=now))
    base = a if a is not None else {'policy': 'assessment@1', 'methodExamined': False, 'derivationVerified': False, 'aiFallbackUsed': False, 'clarificationRequired': False, 'firstError': None}
    k = kernel_decision(event.get('questionId'), event['response'], q['answer'], event.get('working'), **({'geometry': True} if geometry else {}))
    if k is not None:
        ok = k['credit']
        unified = ({**base, 'answerCorrect': ok, 'unresolved': ok is None, 'clarificationRequired': ok is None, 'firstError': base.get('firstError') if ok is False else None, 'source': k['source']},
                   decisions.build(event, grader=k, now=now))
    else:
        source = 'held' if grader_enabled() else 'infrastructure'
        unified = ({**base, 'answerCorrect': None, 'firstError': None, 'clarificationRequired': False, 'unresolved': True, 'source': source},
                   decisions.build(event, failure=source, now=now))
    if geometry:
        unified[1]['workingPolicy'] = 'geometry-working@1'
    mode = mode or grading_mode()
    if mode == 'unified':
        return unified
    # OPENPATH_GRADING=shadow|legacy (migration, UNIFIED_GRADING_ARCHITECTURE.md §13): the earlier policy is authoritative — the trusted
    # grader's verdict only where the question's kernel validated its contract, the stored-answer comparison everywhere else and whenever
    # the grader cannot run. In shadow mode the unified decision is kept beside it for comparison, never used.
    if k is not None and k['source'] == 'kernel':
        ok = k['credit']
    elif _answer_ok(q['type'], event['response']):
        ok = right(q, event['response'])
    else:
        ok = None
    legacy = {**base, 'answerCorrect': ok, 'unresolved': ok is None, 'clarificationRequired': ok is None, 'firstError': base.get('firstError') if ok is False else None,
              'source': 'kernel' if k is not None and k['source'] == 'kernel' else 'legacy'}
    d = decisions.build_legacy(event, ok, legacy['source'], now=now)
    if mode == 'shadow':
        d['shadow'] = {**unified[1], 'decidedBy': 'shadow'}
    return legacy, d


def pathway_active(events):
    choice = next((e for e in reversed(events) if e.get('record') == 'foundation_pathway' and e.get('policy') == 'mathematics-pathway@1'), None)
    return bool(choice and choice.get('active') is True)


def effective_grading_mode(events):
    """Only an explicit versioned learner opt-in changes NEW decisions; never regrade history."""
    choice = next((e for e in reversed(events) if e.get('record') == 'foundation_pathway' and e.get('policy') == 'mathematics-pathway@1'), None)
    return 'unified' if choice and choice.get('active') is True else grading_mode()


def grading_mode():
    """OPENPATH_GRADING: 'unified' (grading-policy@1 authoritative), 'shadow' (earlier policy authoritative, unified recorded beside it) or
    'legacy' (earlier policy only). Quarantine (question-status@1) and written-answer marking apply in every mode."""
    m = getattr(settings, 'OPENPATH_GRADING', 'shadow')
    return m if m in ('unified', 'shadow', 'legacy') else 'shadow'


def credited(q, event):
    """Whether a stored attempt earned answer credit, from its RECORDED verdict (UNIFIED_GRADING_ARCHITECTURE.md §9, D11): the server's
    grading decision, else the assessment this server recorded with it. Only a record with no recorded verdict at all (saved before the
    server recorded assessments) is compared again, with the stored-answer comparison it was graded by; the reconstruction dry run
    reports those."""
    if quarantined(event.get('questionId')):
        return False
    v = decisions.verdict_of(event)
    if v is not None:
        return v == 'correct'
    return right(q, event.get('response', ''))


def independent_at(prior, competency, marks=None):
    """When independent success on this competency was first shown (the app's skillEvidence.independentAt). A written
    answer counts only once an educator has marked it correct (marks: attempt id -> verdict); unmarked, it is not
    yet evidence of anything."""
    qs = content()['questions']
    marks = marks or {}
    seen, distinct = {}, set()
    for e in prior:
        if e.get('record') == 'attempt' and (qs.get(e.get('questionId')) or {}).get('type') in HUMAN and e.get('id') not in marks:
            continue
        q = qs.get(e.get('questionId')) or generated(e.get('questionId')) if e.get('record') == 'attempt' else None
        if not q:
            continue
        # one exposure per problem, whichever answer format (the app's families.ts exposureKey; distinct@1)
        key = exposure(e['questionId'])
        if quarantined(e['questionId']):
            continue  # question-status@1: never an attempt, never evidence
        if decisions.verdict_of(e) == 'unresolved':
            continue  # undecided (set by this server, never by the browser): not an attempt, however many (approved policy P1, D16)
        n = seen[key] = seen.get(key, 0) + 1
        if q['competency'] != competency or n > 1 or e.get('hints') or e.get('solution') or e.get('activity') not in INDEPENDENT:
            continue
        ok = marks.get(e.get('id')) == 'correct' if q['type'] in HUMAN else credited(q, e)
        if ok:
            distinct.add(e['questionId'])
            if len(distinct) >= INDEPENDENT_MIN:
                return timezone.datetime.fromisoformat(e['at'].replace('Z', '+00:00'))
    return None


def _reject(message):
    raise ValidationError({'event': message})


def _text(value, limit):
    return isinstance(value, str) and 0 < len(value) <= limit





def _check_release(release, pupil_prior):
    c = content()
    if not isinstance(release, dict):
        _reject('A curriculum release must be an object.')
    allowed = {'id', 'version', 'status', 'grade', 'title', 'hash', 'source', 'review', 'subjects'}
    if set(release) - allowed or not _text(release.get('id'), 120) or not _text(release.get('version'), 20) or not _text(release.get('title'), 200):
        _reject('Unknown curriculum release fields.')
    if release.get('status') != 'reviewed' or not isinstance(release.get('review'), dict):
        _reject('Only a reviewed curriculum release can be saved for a learner.')
    if release['review'].get('educatorReviewed') is not False:
        _reject('An educator review cannot be claimed from the app.')
    if type(release.get('grade')) is not int or not 1 <= release['grade'] <= 12:
        _reject('A curriculum release needs a grade from 1 to 12.')
    if not isinstance(release.get('source'), dict) or release['source'].get('kind') != 'textbook':
        _reject('A curriculum release says which textbook it came from.')
    if hash_of({**release, 'hash': ''}) != release.get('hash'):
        _reject('The curriculum release does not match its content hash.')
    subjects = release.get('subjects')
    if not isinstance(subjects, list) or not subjects:
        _reject('A curriculum release needs its subjects.')
    def outcomes(node, depth=0):
        # a chapter's own outcomes, then its sections' (any depth, bounded)
        if not isinstance(node, dict) or depth > 8:
            return []
        own = [o for o in node.get('outcomes', []) if isinstance(o, dict)]
        return own + [o for sec in node.get('sections', []) or [] for o in outcomes(sec, depth + 1)]
    for s in subjects:
        for ch in s.get('chapters', []) if isinstance(s, dict) else []:
            for o in outcomes(ch):
                for m in (o.get('mapping') or {}).get('competencies', []):
                    if m.get('status') == 'accepted' and m.get('id') not in c['graph']:
                        _reject('A curriculum release assigns an unknown competency.')
                    if m.get('status') == 'accepted' and (o.get('mapping') or {}).get('verdict') == 'unsupported':
                        _reject('An outcome of an unsupported subject cannot be mapped.')
                prop = (o.get('mapping') or {}).get('proposal')
                if prop and (prop.get('status') != 'provisional-proposal' or prop.get('id') in c['graph']):
                    _reject('A proposal stays provisional and cannot reuse a competency id.')


def _known_release(ref, prior):
    c = content()
    if not isinstance(ref, dict) or set(ref) != {'id', 'version', 'hash'} or not all(_text(ref.get(k), 120) for k in ref):
        return False
    if c['releases'].get((ref['id'], ref['version'])) == ref['hash']:
        return True
    return any(
        e.get('record') == 'curriculum' and isinstance(e.get('release'), dict)
        and (e['release'].get('id'), e['release'].get('version'), e['release'].get('hash')) == (ref['id'], ref['version'], ref['hash'])
        for e in prior
    )


@lru_cache
def _start_here():
    """understanding@1: for each start-here idea (skill, idea), how many questions each of its rounds has."""
    with open(Path(settings.BASE_DIR).parent / ROOT / 'foundations.v1.json', encoding='utf-8') as f:
        return {(e['competency'], e['concept']): [len(r) for r in [e.get('practice') or [], *(e.get('rounds') or [])] if r] for e in json.load(f)['entries']}


def checked_learning(event, pupil):
    c = content()
    record = event.get('record')
    if record not in RECORDS or set(event) - BASE - RECORDS[record] or event.get('kind') != 'learning_record':
        _reject('Unknown learning record or fields.')
    if event.get('learnerId') != str(pupil.pk):
        _reject('A learning record must belong to this learner.')
    if not _text(event.get('id'), 100):
        _reject('A learning record needs an id.')
    if not isinstance(event.get('sessionId'), str) or not event['sessionId'].startswith(f'learn:{pupil.pk}:') or len(event['sessionId']) > 160:
        _reject('A learning visit must belong to this learner.')
    prior = decisions.effective(pupil, PupilEvent.objects.filter(pupil=pupil, subject='mathematics', kind='learning_record').order_by('seq').values_list('body', flat=True))
    if any(e.get('id') == event['id'] for e in prior):
        _reject('This activity ID already exists. Reload to confirm a retry.')
    now = server_now(pupil)

    if record == 'enrol':
        if type(event.get('grade')) is not int or not 1 <= event['grade'] <= 12:
            _reject('Choose a grade from 1 to 12.')
        if not isinstance(event.get('academicYear'), str) or not re.fullmatch(r'20\d\d-\d\d', event['academicYear']):
            _reject('An academic year looks like 2026-27.')
        if not _known_release(event.get('curriculum'), prior):
            _reject('Unknown curriculum release (or its content has changed).')
    elif record == 'topic_session':
        if event.get('stage') not in ('diagnostic', 'plan'):
            _reject('Unknown topic session stage.')
        if event['stage'] == 'diagnostic' and 'minutes' in event:
            _reject('Select a duration only after diagnosis.')
        if event['stage'] == 'plan' and (type(event.get('minutes')) is not int or event['minutes'] not in (15, 30, 60)):
            _reject('Choose a 15, 30 or 60 minute session.')
        current = next((e for e in reversed(prior) if e.get('record') == 'enrol'), None)
        if not current or event.get('academicYear') != current.get('academicYear') or current.get('grade') != 7 or event.get('curriculum') != current.get('curriculum'):
            _reject('A session plan must use the learner current Grade 7 curriculum.')
        if event.get('target') not in c['modules'] or not _known_release(event.get('curriculum'), prior):
            _reject('Unknown session target or curriculum.')
    elif record == 'study_session':
        event = _study_session(event, prior, pupil, c)
    elif record == 'foundation_pathway':
        if event.get('policy') != 'mathematics-pathway@1' or not isinstance(event.get('target'), str) or event.get('target') not in c['graph'] or type(event.get('active')) is not bool:
            _reject('Unknown mathematics pathway or target.')
    elif record == 'goal':
        if event.get('pathway') not in c['goals'] or type(event.get('active')) is not bool:
            _reject('Unknown goal pathway.')
        if 'targetYear' in event and (type(event['targetYear']) is not int or not 2026 <= event['targetYear'] <= 2045):
            _reject('A target year from 2026 to 2045.')
    elif record == 'curriculum':
        _check_release(event.get('release'), prior)
    elif record == 'attempt':
        q = c['questions'].get(event.get('questionId')) or generated(event.get('questionId'))
        if not q:
            _reject('Unknown question.')
        if event.get('competency') != q['competency']:
            _reject('The question belongs to another skill.')
        if event.get('activity') not in ACTIVITIES:
            _reject('Unknown activity.')
        if 'ms' in event and (type(event['ms']) is not int or not 1 <= event['ms'] <= 600_000):
            _reject('The time on the question must be a whole number of milliseconds, up to ten minutes.')
        if type(event.get('hints')) is not int or not 0 <= event['hints'] <= 5 or type(event.get('solution')) is not bool:
            _reject('Hints and solutions are recorded as given.')
        w = event.get('working', [])
        # calculus-working@1: a calculus derivation may be long; other working stays short
        lines, chars = (100, 200) if LONG_WORKING.search(q['competency']) else (8, 80)
        if not isinstance(w, list) or len(w) > lines or not all(isinstance(x, str) and len(x) <= chars for x in w):
            _reject(f'Working is at most {lines} lines of {chars} characters.')
        if not isinstance(event.get('response'), str) or len(event['response']) > (WRITTEN_LIMIT if q['type'] in HUMAN else 300 if q['type'] in NEW_TYPES or q['type'] == 'set' else 80) or (not event['response'].strip() and not any(line.strip() for line in w)):
            _reject('That answer is too long, or empty.')
        if isinstance(event.get('context'), str) and event['context'].startswith('study:'):
            plan_id = event['context'][6:]
            visits = [e for e in prior if e.get('record') == 'study_session' and e.get('planId') == plan_id]
            if not visits or visits[-1]['phase'] == 'ended':
                _reject('Open this study session before recording answers; a completed summary is final.')
        # an answer after the learner opened this skill's lesson in the same visit is assisted (lesson-review@1). review-wrong@1: that
        # is applied after grading, to answers that were not wrong: a wrong answer stays evidence of what went wrong (the engine
        # does not read a helped wrong answer as a slip, so a slip repeated after reading the lesson was never looked into)
        reviewed = any(e.get('record') == 'teach' and e.get('rule') == 'foundation-lesson-review@1' and e.get('sessionId') == event['sessionId']
                       and e.get('competency') == q['competency'] for e in prior)
        if isinstance(event.get('context'), str) and event['context'].startswith('reentry:'):
            from .kernel_grader import run
            from .models import HandoverAcknowledgement
            if event['context'] != f"reentry:{q['competency']}" or event['activity'] != 'diagnostic' or event['hints'] or reviewed or event['solution']:
                _reject('Re-entry must be the offered fresh question on your own.')
            from .handover import _json as acknowledgement_json
            acknowledgements = [acknowledgement_json(a) for a in HandoverAcknowledgement.objects.filter(pupil=pupil)]
            reply = run([{'operation': 'reentry', 'learner': str(pupil.pk), 'competency': q['competency'],
                          'questionId': event['questionId'], 'now': now.timestamp() * 1000,
                          'events': prior, 'acknowledgements': acknowledgements, 'sessionId': event['sessionId']}])
            if not reply or reply[0] != {'allowed': True}:
                _reject('This re-entry is not available. Reload for the current next step; no allowance was used.')
        deep = isinstance(event.get('context'), str) and event['context'].startswith('deep:')
        if 'context' in event and not (_text(event['context'], DEEP_CONTEXT_LIMIT) and DEEP_CONTEXT.fullmatch(event['context']) if deep else _text(event['context'], 80)):
            _reject('Invalid context.')
        if 'assessment' in event and not _assessment_ok(event['assessment'], q):
            _reject('The assessment result is malformed.')
        decided, decision = _decide(event, q, now, mode=effective_grading_mode(prior), geometry=pathway_active(prior))
        if decided is not None:
            event = {**event, 'assessment': decided}
        shadow = decision.pop('shadow', None)
        if shadow is not None:
            event = {**event, 'shadowDecision': shadow}  # shadow mode: kept for the comparison report, never used for credit or replay
        # grading-decision@1 (stage 7): the server's decision is kept in the immutable event body and appended to the decision log (views.py)
        event = {**event, 'decision': decision}
        if reviewed and (event.get('assessment') or {}).get('answerCorrect') is not False:
            event = {**event, 'hints': max(1, event['hints'])}
        if event['activity'] == 'retention':
            # the same rule as the app (status@1): two distinct right first answers on your own, then seven full days
            from .models import WrittenMark
            marks = dict(WrittenMark.objects.filter(pupil=pupil).values_list('attempt_id', 'verdict'))
            since = independent_at(prior, q['competency'], marks)
            if since is None or now - since < RETENTION_DELAY:
                _reject('The delayed check is not due yet.')
    elif record == 'teach':
        if 'methodAlignment' in event and (not isinstance(event['methodAlignment'], str) or not re.fullmatch(r'method-alignment@1:[0-9a-f]{64}', event['methodAlignment'])):
            _reject('Invalid method alignment policy.')
        # usage@1: the exact explanation revision shown, "<competency>#<strategy>@sha256:<hex>", naming this event's own lesson
        if 'explanation' in event and (not isinstance(event['explanation'], str) or event['explanation'].split('@sha256:')[0] != f"{event.get('competency')}#{event.get('strategy')}" or not re.fullmatch(r'[^@]+@sha256:[0-9a-f]{64}', event['explanation'])):
            _reject('Invalid explanation revision.')
        m = c['modules'].get(event.get('competency'))
        if not m or event.get('strategy') not in {s['id'] for s in m['strategies']} or not _text(event.get('rule'), 40):
            _reject('Unknown teaching for this skill.')
        if 'episode' in event:
            m = DEEP_EPISODE.fullmatch(event['episode']) if _text(event['episode'], 200) else None
            # the recovery must exist: the original's first saved answer, at exactly that (server) time
            if not m or not any(e.get('record') == 'attempt' and e.get('questionId') == m[1] and e.get('at') == m[2] for e in prior):
                _reject('Unknown recovery for this lesson.')
    elif record == 'skip':
        if not _text(event.get('target'), 120):
            _reject('Invalid skip.')
    elif record == 'understand':
        whole = lambda v: isinstance(v, int) and not isinstance(v, bool)
        rounds = _start_here().get((event.get('competency'), event.get('concept')))
        if event.get('policy') != 'understanding@1' or not rounds:
            _reject('Unknown start-here idea for this skill.')
        r, asked, first = event.get('round'), event.get('asked'), event.get('firstTry')
        if not (whole(r) and whole(asked) and whole(first)) or not 0 <= r < len(rounds) or asked != rounds[r] or not 0 <= first <= asked:
            _reject('Invalid start-here round.')
    elif record == 'why':
        step = event.get('step')
        if event.get('policy') != 'why-taps@1' or not _text(event.get('competency'), 120) or not _text(event.get('screen'), 200) or not (isinstance(step, int) and not isinstance(step, bool) and -1 <= step <= 30):
            _reject('Invalid why tap.')
    elif record == 'explore':
        if event.get('policy') != 'own-numbers@1' or not _text(event.get('competency'), 120) or not _text(event.get('screen'), 200) or not isinstance(event.get('values'), str) or not OWN_VALUES.fullmatch(event['values']):
            _reject('Invalid own numbers.')
    # the server keeps the time: the delayed check and everything else is measured by it
    return {**event, 'at': now.isoformat().replace('+00:00', 'Z'), 'savedAt': now.isoformat()}


def _study_session(event, prior, pupil, c):
    """Cumulative client timing + server-counted performance, never mastery evidence."""
    plan = next((e for e in prior if e.get('id') == event.get('planId') and e.get('record') == 'topic_session' and e.get('stage') == 'plan'), None)
    if not plan:
        _reject('A study session needs this learner saved study plan.')
    visits = [e for e in prior if e.get('record') == 'study_session' and e.get('planId') == plan['id']]
    last = visits[-1] if visits else None
    phase = event.get('phase')
    if type(event.get('revision')) is not int or event['revision'] != (last['revision'] + 1 if last else 0):
        _reject('Reload the latest study session before saving another checkpoint.')
    if (last and last['phase'] == 'ended') or phase not in ('start', 'active', 'ended') or (phase == 'start') != (last is None):
        _reject('A study session starts once and ends once. Its saved summary is final.')
    clock = event.get('time')
    keys = {'activeMs', 'solvingMs', 'idleMs'}
    if not isinstance(clock, dict) or set(clock) != keys or any(type(v) is not int or not 0 <= v <= 86_400_000 for v in clock.values()):
        _reject('Invalid cumulative study timing.')
    before = last['time'] if last else dict.fromkeys(keys, 0)
    if any(clock[k] < before[k] for k in keys) or clock['solvingMs'] - before['solvingMs'] > clock['activeMs'] - before['activeMs']:
        _reject('Timing must be cumulative; solving time is part of active time.')
    if phase == 'start' and any(clock.values()):
        _reject('Start a new study clock at zero.')
    if phase != 'ended':
        if 'advice' in event:
            _reject('Recommendations belong to the completed session summary.')
        return event
    advice = event.get('advice')
    if not isinstance(advice, dict) or set(advice) != {'gaps', 'morePractice', 'next'}:
        _reject('A session summary needs the shared planner recommendations.')
    gaps, more, nxt = advice['gaps'], advice['morePractice'], advice['next']
    if not isinstance(more, list) or len(more) > 200 or len(set(x for x in more if isinstance(x, str))) != len(more) or any(not isinstance(x, str) or x not in c['graph'] for x in more):
        _reject('Unknown practice competency.')
    if not isinstance(nxt, dict) or set(nxt) != {'competency', 'reason'} or (nxt['competency'] is not None and (not isinstance(nxt['competency'], str) or nxt['competency'] not in c['graph'])) or not _text(nxt['reason'], 1000):
        _reject('Unknown next recommendation.')
    if not isinstance(gaps, list) or len(gaps) > 100:
        _reject('Invalid prerequisite findings.')
    attempts = [e for e in prior if e.get('record') == 'attempt' and e.get('context') == f"study:{plan['id']}"]
    for gap in gaps:
        if not isinstance(gap, dict) or set(gap) != {'competency', 'reason', 'sourceQuestion'} or not isinstance(gap['competency'], str) or gap['competency'] not in c['graph'] or not _text(gap['reason'], 1000) or not any(a['questionId'] == gap['sourceQuestion'] for a in prior if a.get('record') == 'attempt'):
            _reject('A prerequisite finding needs its recorded source question.')
    from .models import WrittenMark
    marks = dict(WrittenMark.objects.filter(pupil=pupil).values_list('attempt_id', 'verdict'))
    correct, incorrect, pending = [], [], []
    for a in attempts:
        q = c['questions'].get(a['questionId']) or generated(a['questionId'])
        if quarantined(a['questionId']) or decisions.verdict_of(a) == 'unresolved':
            continue  # question-status@1 and approved policy P1 (D19): neither correct nor incorrect (kept in attemptIds as answered)
        if q['type'] in HUMAN and a['id'] not in marks:
            pending.append(a['id'])
        elif (marks.get(a['id']) == 'correct' if q['type'] in HUMAN else credited(q, a)):
            correct.append(a['id'])
        else:
            incorrect.append(a['id'])
    return {**event, 'summary': {**advice, 'attemptIds': [a['id'] for a in attempts], 'correctIds': correct, 'incorrectIds': incorrect, 'pendingIds': pending, 'competencies': list(dict.fromkeys(a['competency'] for a in attempts))}}
