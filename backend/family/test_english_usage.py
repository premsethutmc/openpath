from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from io import StringIO

from family.english_usage import usage
from family.models import Pupil, PupilEvent


class EnglishUsageTests(TestCase):
    def test_counts_by_activity_without_names_or_text(self):
        user = get_user_model().objects.create_user(username="p@example.com", email="p@example.com", password="x-long-password")
        pupil = Pupil.objects.create(parent=user, display_name="Secretname", consent_policy="guardian")
        # dated from the real clock: the english_usage command counts the last 30 days from now, so a fixed date expires
        now = timezone.now().replace(hour=12, minute=0, second=0, microsecond=0)
        seq = iter(range(1, 100))

        def add(kind, at, **body):
            PupilEvent.objects.create(pupil=pupil, subject="english", seq=next(seq), kind=kind, occurred_at=at, body={"kind": kind, **body})

        t = now - timedelta(days=1)
        add("dictation", t, record={"type": "start", "sitting": "d1", "level": 2})
        add("dictation", t + timedelta(minutes=1), record={"type": "answer", "sitting": "d1", "perfectFirst": True, "typed": "The cat sat."})
        add("dictation", t + timedelta(minutes=2), record={"type": "answer", "sitting": "d1", "perfectFirst": False, "typed": "the dog"})
        add("dictation", t + timedelta(minutes=4), record={"type": "end", "sitting": "d1", "asked": 2, "perfectFirst": 1})
        add("grammar_use", t, record={"type": "start", "sitting": "g1", "level": 3})
        add("spell_session", t, session="sp:1")
        add("spell_answer", t + timedelta(minutes=1), session="sp:1", correct=True, response="garden")
        add("spell_end", t + timedelta(minutes=2), session="sp:1", reason="finished")
        add("dictation", now - timedelta(days=40), record={"type": "start", "sitting": "old", "level": 1})
        add("flag", t, item={"id": "grammar:gu.articles.01", "version": 0}, note="marked_wrong")
        add("flag", t, item={"id": "grammar:gu.articles.01", "version": 0}, note="confusing")
        add("flag", t, item={"id": "q-engine-item", "version": 3}, note="My own words about it")
        # reading-ai@1: two answers checked again by the AI, one turned right and then reported
        add("written_answer", t, record={"type": "answer", "sitting": "w1", "id": "wa.L1.T.1", "level": 1, "correct": True, "tries": 1, "ai": "right"})
        add("written_answer", t, record={"type": "answer", "sitting": "w1", "id": "wa.L1.T.2", "level": 1, "correct": False, "tries": 2, "ai": "wrong"})
        add("flag", t + timedelta(minutes=1), item={"id": "written:wa.L1.T.1", "version": 0}, note="marked_wrong")
        u = usage(30, now=now)
        rows = {a["activity"]: a for a in u["activities"]}
        d = rows["Listen and write"]
        self.assertEqual([d["children"], d["started"], d["finished"], d["answers"], d["right_pct"], d["median_minutes"]], [1, 1, 1, 2, 50, 4.0])
        g = rows["Grammar"]
        self.assertEqual([g["started"], g["finished"]], [1, 0], "a sitting started and not finished shows as such")
        s = rows["Spelling"]
        self.assertEqual([s["started"], s["finished"], s["right_pct"]], [1, 1, 100])
        self.assertEqual([u["children_active"], u["children_active_last_7_days"]], [1, 1])
        out = StringIO()
        call_command("english_usage", stdout=out)
        text = out.getvalue()
        for private in ("Secretname", "garden", "The cat sat", "p@example.com"):
            self.assertNotIn(private, text)
        self.assertIn("Listen and write | 1 | 1 | 1 | 1 | 2 | 50 | 4.0", text)
        self.assertEqual(u["flags"][0], {"question": "grammar:gu.articles.01", "reports": 2, "reasons": {"marked_wrong": 1, "confusing": 1}})
        self.assertEqual(u["reading_ai"], {"checked": 2, "turned_right": 1, "then_reported": 1})
        self.assertIn("reading answers checked again by the AI: 2; turned right 1; of those, then reported as looking wrong 1", text)
        self.assertIn("grammar:gu.articles.01 | 2 | marked_wrong 1, confusing 1", text)
        self.assertNotIn("My own words", text)
