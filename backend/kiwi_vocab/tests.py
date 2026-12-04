import gzip
import json
import os
import tempfile
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework import status
from kiwi_vocab.models import Root, VocabularyWord
from kiwi_vocab.phonetics import word_to_respelling
from kiwi_vocab.review_utils import normalize_review_history

User = get_user_model()


class KiwiVocabTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.root = Root.objects.create(
            morpheme='chron',
            language='Greek',
            core_meaning='time',
            mnemonic='chronometer',
            thematic_cluster='Cognition',
            sat_tier='Tier 1 High-Yield'
        )
        self.word1 = VocabularyWord.objects.create(
            word='anachronism',
            root=self.root,
            prefix='ana-',
            suffix='-ism',
            definition='A thing belonging to a period other than that in which it exists.',
            sat_sentence='A grandfather clock in a spaceship was an anachronism.'
        )
        self.word2 = VocabularyWord.objects.create(
            word='chronic',
            root=self.root,
            definition='Persisting for a long time or constantly recurring.',
            sat_sentence='He suffered from chronic fatigue.'
        )

    def test_vocab_roots_endpoint(self):
        res = self.client.get('/api/vocab/roots/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)
        self.assertEqual(res.data[0]['morpheme'], 'chron')
        self.assertEqual(res.data[0]['thematic_cluster'], 'Cognition')
        self.assertEqual(res.data[0]['sat_tier'], 'Tier 1 High-Yield')
        self.assertEqual(len(res.data[0]['words']), 2)

    def test_vocab_roots_filtering_by_cluster_and_tier(self):
        res_cluster = self.client.get('/api/vocab/roots/?cluster=Cognition')
        self.assertEqual(res_cluster.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_cluster.data), 1)

        res_wrong_cluster = self.client.get('/api/vocab/roots/?cluster=Motion%20%26%20Travel')
        self.assertEqual(res_wrong_cluster.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_wrong_cluster.data), 0)

        res_tier = self.client.get('/api/vocab/roots/?tier=Tier 1 High-Yield')
        self.assertEqual(res_tier.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_tier.data), 1)

    def test_vocab_words_endpoint(self):
        res = self.client.get('/api/vocab/words/?search=chronic')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)
        self.assertEqual(res.data[0]['word'], 'chronic')

    def test_vocab_session_endpoint(self):
        res = self.client.get('/api/vocab/session/?count=5')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 2)  # 2 words exist, both returned

    def test_vocab_daily_guest_session_endpoint(self):
        res1 = self.client.get('/api/vocab/session/?daily=1&date=2026-11-09')
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        self.assertTrue(len(res1.data) > 0)
        # Deterministic: Same date yields same word sequence
        res2 = self.client.get('/api/vocab/session/?daily=1&date=2026-11-09')
        self.assertEqual([w['id'] for w in res1.data], [w['id'] for w in res2.data])

    def test_vocab_stats_endpoint(self):
        res = self.client.get('/api/vocab/stats/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['total_roots'], 1)
        self.assertEqual(res.data['total_words'], 2)

    def test_additional_root_origins_validation_and_filtering(self):
        french_root = Root.objects.create(
            morpheme='parl',
            language='Old French',
            core_meaning='speak',
        )
        french_root.full_clean()
        german_root = Root.objects.create(
            morpheme='wander',
            language='German',
            core_meaning='roam',
        )
        german_root.full_clean()

        res_french = self.client.get('/api/vocab/roots/?language=French')
        self.assertEqual(res_french.status_code, status.HTTP_200_OK)
        self.assertEqual([r['morpheme'] for r in res_french.data], ['parl'])

        res_german = self.client.get('/api/vocab/roots/?language=German')
        self.assertEqual(res_german.status_code, status.HTTP_200_OK)
        self.assertEqual([r['morpheme'] for r in res_german.data], ['wander'])

    def test_word_mnemonic_patch_and_serialization(self):
        # Default empty mnemonic is exposed on word and nested root endpoints
        res_get = self.client.get(f'/api/vocab/words/{self.word1.id}/')
        self.assertEqual(res_get.status_code, status.HTTP_200_OK)
        self.assertEqual(res_get.data['mnemonic'], '')
        self.assertEqual(res_get.data['root_details']['mnemonic'], 'chronometer')

        # Non-staff user cannot update word mnemonic
        regular_user = User.objects.create_user(username='student', password='pw')
        self.client.force_authenticate(user=regular_user)
        res_forbidden = self.client.patch(
            f'/api/vocab/words/{self.word1.id}/',
            {'mnemonic': 'Should not work'},
            format='json'
        )
        self.assertEqual(res_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Staff user can set and clear word-specific mnemonic
        staff_user = User.objects.create_user(username='editor', password='pw', is_staff=True)
        self.client.force_authenticate(user=staff_user)
        res_patch = self.client.patch(
            f'/api/vocab/words/{self.word1.id}/',
            {'mnemonic': 'A wristwatch in ancient Rome = out of time'},
            format='json'
        )
        self.assertEqual(res_patch.status_code, status.HTTP_200_OK)
        self.assertEqual(res_patch.data['mnemonic'], 'A wristwatch in ancient Rome = out of time')
        self.word1.refresh_from_db()
        self.assertEqual(self.word1.mnemonic, 'A wristwatch in ancient Rome = out of time')

        # Clearing mnemonic restores empty string so frontend falls back to root mnemonic
        res_clear = self.client.patch(
            f'/api/vocab/words/{self.word1.id}/',
            {'mnemonic': ''},
            format='json'
        )
        self.assertEqual(res_clear.status_code, status.HTTP_200_OK)
        self.assertEqual(res_clear.data['mnemonic'], '')
        self.word1.refresh_from_db()
        self.assertEqual(self.word1.mnemonic, '')

    def test_verification_history_tracks_timestamps_across_transitions(self):
        staff_user = User.objects.create_user(
            username='reviewer',
            email='reviewer@kiwi.edu',
            password='pw',
            is_staff=True,
        )
        self.client.force_authenticate(user=staff_user)

        # 1. Verify word without explicit history array -> backend records timestamped entry
        res_verify = self.client.patch(
            f'/api/vocab/words/{self.word1.id}/',
            {
                'review': {
                    'verified': True,
                    'verifiedBy': 'Dr. Lin',
                    'notes': 'Checked against OED.',
                }
            },
            format='json',
        )
        self.assertEqual(res_verify.status_code, status.HTTP_200_OK)
        rev1 = res_verify.data['review']
        self.assertTrue(rev1['verified'])
        self.assertIsNotNone(rev1['verifiedAt'])
        self.assertEqual(len(rev1['history']), 1)
        self.assertEqual(rev1['history'][0]['action'], 'verified')
        self.assertEqual(rev1['history'][0]['by'], 'Dr. Lin')
        self.assertEqual(rev1['history'][0]['notes'], 'Checked against OED.')
        first_timestamp = rev1['history'][0]['timestamp']

        # 2. Unverify word -> verifiedAt cleared, previous verification remains in history
        res_unverify = self.client.patch(
            f'/api/vocab/words/{self.word1.id}/',
            {
                'review': {
                    'verified': False,
                    'verifiedBy': 'Dr. Lin',
                    'notes': 'Needs updated SAT sentence.',
                }
            },
            format='json',
        )
        self.assertEqual(res_unverify.status_code, status.HTTP_200_OK)
        rev2 = res_unverify.data['review']
        self.assertFalse(rev2['verified'])
        self.assertIsNone(rev2['verifiedAt'])
        self.assertEqual(len(rev2['history']), 2)
        self.assertEqual(rev2['history'][0]['action'], 'unverified')
        self.assertFalse(rev2['history'][0]['verified'])
        self.assertEqual(rev2['history'][1]['action'], 'verified')
        self.assertEqual(rev2['history'][1]['timestamp'], first_timestamp)

        # 3. Edit definition and re-verify -> records edited_and_verified entry
        res_reverify = self.client.patch(
            f'/api/vocab/words/{self.word1.id}/',
            {
                'definition': 'An object or custom belonging to a different historical period.',
                'review': {
                    'verified': True,
                    'verifiedBy': 'Dr. Lin',
                    'notes': 'Clarified SAT definition.',
                },
            },
            format='json',
        )
        self.assertEqual(res_reverify.status_code, status.HTTP_200_OK)
        rev3 = res_reverify.data['review']
        self.assertTrue(rev3['verified'])
        self.assertEqual(len(rev3['history']), 3)
        self.assertEqual(rev3['history'][0]['action'], 'edited_and_verified')
        self.assertIn('definition', rev3['history'][0]['summary'])

    def test_verification_history_merges_legacy_and_client_entries_without_duplicates(self):
        # Seed legacy review lacking a history array
        self.word2.review = {
            'verified': True,
            'verifiedAt': '2026-10-01T12:00:00+00:00',
            'verifiedBy': 'Legacy Editor',
            'notes': 'Initial seed verification.',
        }
        self.word2.save()

        legacy_normalized = normalize_review_history(self.word2.review)
        self.assertEqual(len(legacy_normalized), 1)
        self.assertEqual(legacy_normalized[0]['timestamp'], '2026-10-01T12:00:00+00:00')

        staff_user = User.objects.create_user(username='editor2', password='pw', is_staff=True)
        self.client.force_authenticate(user=staff_user)

        client_entry = {
            'id': 'client-evt-1',
            'action': 'attestation_updated',
            'verified': True,
            'timestamp': '2026-11-14T21:00:00+00:00',
            'by': 'Editor Two',
            'notes': 'Confirmed Greek root chron.',
            'summary': 'Updated editorial attestation',
        }
        res = self.client.patch(
            f'/api/vocab/words/{self.word2.id}/',
            {
                'review': {
                    'verified': True,
                    'verifiedAt': '2026-11-14T21:00:00+00:00',
                    'verifiedBy': 'Editor Two',
                    'notes': 'Confirmed Greek root chron.',
                    'history': [client_entry],
                }
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        history = res.data['review']['history']
        self.assertEqual(len(history), 2)
        self.assertEqual(history[0]['id'], 'client-evt-1')
        self.assertEqual(history[1]['by'], 'Legacy Editor')

        # Re-sending the same client entry does not duplicate it
        res_dup = self.client.patch(
            f'/api/vocab/words/{self.word2.id}/',
            {
                'review': {
                    'verified': True,
                    'verifiedAt': '2026-11-14T21:00:00+00:00',
                    'verifiedBy': 'Editor Two',
                    'notes': 'Confirmed Greek root chron.',
                    'history': [client_entry],
                }
            },
            format='json',
        )
        self.assertEqual(res_dup.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_dup.data['review']['history']), 2)

    def test_export_vocab_seed_preserves_history_when_unverified(self):
        self.word1.review = {
            'verified': False,
            'verifiedAt': None,
            'verifiedBy': 'Admin',
            'notes': '',
            'history': [
                {
                    'id': 'vh-unverify-1',
                    'action': 'unverified',
                    'verified': False,
                    'timestamp': '2026-11-14T20:00:00+00:00',
                    'by': 'Admin',
                    'notes': '',
                    'summary': 'Marked as unverified',
                }
            ],
        }
        self.word1.save()

        with tempfile.TemporaryDirectory() as tmpdir:
            out_path = os.path.join(tmpdir, 'seed_out.json')
            call_command('export_vocab_seed', file=out_path)
            with open(out_path, 'r', encoding='utf-8') as f:
                exported = json.load(f)

        words_by_name = {w['word']: w for r in exported for w in r['words']}
        self.assertIn('review', words_by_name['anachronism'])
        self.assertEqual(len(words_by_name['anachronism']['review']['history']), 1)

    def test_unpublish_and_republish_word_visibility_and_history(self):
        # Verify word1 first
        staff_user = User.objects.create_user(
            username='publisher_admin',
            email='admin@kiwi.edu',
            password='pw',
            is_staff=True,
        )
        regular_user = User.objects.create_user(username='student2', password='pw')

        self.client.force_authenticate(user=regular_user)
        res_forbidden = self.client.patch(
            f'/api/vocab/words/{self.word1.id}/',
            {'is_published': False},
            format='json',
        )
        self.assertEqual(res_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=staff_user)
        res_verify = self.client.patch(
            f'/api/vocab/words/{self.word1.id}/',
            {'review': {'verified': True, 'verifiedBy': 'Admin', 'notes': 'Verified entry'}},
            format='json',
        )
        self.assertEqual(res_verify.status_code, status.HTTP_200_OK)
        self.assertTrue(res_verify.data['is_published'])

        # Unpublish word1 without sending review -> preserves verified status & logs 'unpublished'
        res_unpub = self.client.patch(
            f'/api/vocab/words/{self.word1.id}/',
            {'is_published': False},
            format='json',
        )
        self.assertEqual(res_unpub.status_code, status.HTTP_200_OK)
        self.assertFalse(res_unpub.data['is_published'])
        self.assertTrue(res_unpub.data['review']['verified'])
        self.assertIsNotNone(res_unpub.data['review']['verifiedAt'])
        self.assertEqual(res_unpub.data['review']['history'][0]['action'], 'unpublished')

        # Public/student endpoints exclude unpublished word1
        self.client.force_authenticate(user=regular_user)
        res_words_student = self.client.get('/api/vocab/words/')
        self.assertEqual([w['word'] for w in res_words_student.data], ['chronic'])

        res_roots_student = self.client.get('/api/vocab/roots/')
        self.assertEqual([w['word'] for w in res_roots_student.data[0]['words']], ['chronic'])

        res_session = self.client.get('/api/vocab/session/?count=5')
        self.assertEqual([w['word'] for w in res_session.data], ['chronic'])

        res_daily = self.client.get('/api/vocab/session/?daily=1&date=2026-11-16')
        self.assertEqual([w['word'] for w in res_daily.data], ['chronic'])

        res_stats = self.client.get('/api/vocab/stats/')
        self.assertEqual(res_stats.data['total_words'], 1)
        self.assertEqual(res_stats.data['root_mastery'][0]['total_words'], 1)

        # Even if a student passes include_unpublished=1, it is ignored
        res_student_bypass = self.client.get('/api/vocab/words/?include_unpublished=1')
        self.assertEqual([w['word'] for w in res_student_bypass.data], ['chronic'])

        # Staff with include_unpublished=1 sees both words
        self.client.force_authenticate(user=staff_user)
        res_staff_all = self.client.get('/api/vocab/words/?include_unpublished=1')
        self.assertEqual(sorted(w['word'] for w in res_staff_all.data), ['anachronism', 'chronic'])

        res_roots_staff = self.client.get('/api/vocab/roots/?include_unpublished=1')
        self.assertEqual(sorted(w['word'] for w in res_roots_staff.data[0]['words']), ['anachronism', 'chronic'])

        # Export preserves is_published=False
        with tempfile.TemporaryDirectory() as tmpdir:
            out_path = os.path.join(tmpdir, 'seed_unpub.json')
            call_command('export_vocab_seed', file=out_path)
            with open(out_path, 'r', encoding='utf-8') as f:
                exported = json.load(f)
        words_by_name = {w['word']: w for r in exported for w in r['words']}
        self.assertIs(words_by_name['anachronism']['is_published'], False)
        self.assertNotIn('is_published', words_by_name['chronic'])

        # Staff can re-publish word1
        res_repub = self.client.patch(
            f'/api/vocab/words/{self.word1.id}/',
            {'is_published': True},
            format='json',
        )
        self.assertEqual(res_repub.status_code, status.HTTP_200_OK)
        self.assertTrue(res_repub.data['is_published'])
        self.assertEqual(res_repub.data['review']['history'][0]['action'], 'published')

        self.client.force_authenticate(user=regular_user)
        res_words_after = self.client.get('/api/vocab/words/')
        self.assertEqual(sorted(w['word'] for w in res_words_after.data), ['anachronism', 'chronic'])

    def test_word_to_respelling_student_friendly_style(self):
        self.assertEqual(word_to_respelling('audit'), 'AW-dit')
        self.assertEqual(word_to_respelling('captivate'), 'KAP-tih-vayt')
        self.assertEqual(word_to_respelling('susceptible', '/səˈsɛptəbəl/'), 'suh-SEP-tuh-buhl')
        self.assertEqual(word_to_respelling('acclivity'), 'uh-KLIV-uh-tee')
        # Falls back to IPA when word is not in CMUdict or overrides
        self.assertEqual(word_to_respelling('customword', '/kəˈstʌmwɜːrd/'), 'kuh-STUM-wurd')

    def test_update_phonetic_pronunciations_preserves_all_other_fields(self):
        self.word1.pronunciation = '/əˈnækrənɪzəm/'
        self.word1.mnemonic = 'ana (back) + chron (time)'
        self.word1.review = {'verified': True, 'notes': 'Keep intact'}
        self.word1.is_published = False
        self.word1.save()

        audit_root = Root.objects.create(morpheme='aud', language='Latin', core_meaning='hear')
        audit_word = VocabularyWord.objects.create(
            word='audit',
            root=audit_root,
            prefix='aud-',
            suffix='',
            definition='An official inspection of accounts.',
            sat_sentence='The agency initiated an audit.',
            connotation='negative',
            part_of_speech='noun',
            pronunciation='',
        )

        call_command('update_phonetic_pronunciations', skip_fixtures=True)

        self.word1.refresh_from_db()
        audit_word.refresh_from_db()

        self.assertEqual(audit_word.pronunciation, 'AW-dit')
        self.assertEqual(audit_word.definition, 'An official inspection of accounts.')
        self.assertEqual(audit_word.sat_sentence, 'The agency initiated an audit.')
        self.assertEqual(audit_word.prefix, 'aud-')
        self.assertEqual(audit_word.connotation, 'negative')
        self.assertEqual(audit_word.part_of_speech, 'noun')

        self.assertEqual(self.word1.pronunciation, 'uh-NAK-ruh-niz-uhm')
        self.assertEqual(self.word1.mnemonic, 'ana (back) + chron (time)')
        self.assertEqual(self.word1.review, {'verified': True, 'notes': 'Keep intact'})
        self.assertFalse(self.word1.is_published)

        with tempfile.TemporaryDirectory() as tmpdir:
            out_path = os.path.join(tmpdir, 'seed_pron.json')
            call_command('export_vocab_seed', file=out_path)
            with open(out_path, 'r', encoding='utf-8') as f:
                exported = json.load(f)
        words_by_name = {w['word']: w for r in exported for w in r['words']}
        self.assertEqual(words_by_name['audit']['pronunciation'], 'AW-dit')
        self.assertEqual(words_by_name['anachronism']['pronunciation'], 'uh-NAK-ruh-niz-uhm')

    def test_multi_root_word_assignment_ordering_filtering_and_stats(self):
        from platform_core.models import StudyLog

        metr_root = Root.objects.create(
            morpheme='metr / meter',
            language='Greek',
            core_meaning='measure',
            thematic_cluster='Quantity & Relation',
            sat_tier='Tier 2 Multipliers',
        )
        # Seed existing verification on word2 to ensure editing roots preserves history
        self.word2.review = {
            'verified': True,
            'verifiedAt': '2026-11-01T10:00:00+00:00',
            'verifiedBy': 'Admin',
            'notes': 'Previously verified.',
            'history': [
                {
                    'id': 'vh-existing-1',
                    'action': 'verified',
                    'verified': True,
                    'timestamp': '2026-11-01T10:00:00+00:00',
                    'by': 'Admin',
                    'notes': 'Previously verified.',
                    'summary': 'Marked as verified',
                }
            ],
        }
        self.word2.save()

        staff_user = User.objects.create_user(username='multi_admin', password='pw', is_staff=True)
        self.client.force_authenticate(user=staff_user)

        # Reject empty roots list
        res_empty = self.client.patch(
            f'/api/vocab/words/{self.word2.id}/',
            {'roots': []},
            format='json',
        )
        self.assertEqual(res_empty.status_code, status.HTTP_400_BAD_REQUEST)

        # Assign ordered multi-roots [metr_root, self.root] -> metr_root becomes primary root
        res_patch = self.client.patch(
            f'/api/vocab/words/{self.word2.id}/',
            {
                'roots': [metr_root.id, self.root.id],
                'review': {
                    'verified': True,
                    'verifiedBy': 'Admin',
                    'notes': 'Assigned multiple roots.',
                },
            },
            format='json',
        )
        self.assertEqual(res_patch.status_code, status.HTTP_200_OK)
        self.assertEqual(res_patch.data['roots'], [metr_root.id, self.root.id])
        self.assertEqual([r['id'] for r in res_patch.data['roots_details']], [metr_root.id, self.root.id])
        self.assertEqual(res_patch.data['root'], metr_root.id)
        self.assertTrue(res_patch.data['review']['verified'])
        self.assertEqual(len(res_patch.data['review']['history']), 2)
        self.assertIn('roots', res_patch.data['review']['history'][0]['summary'])

        # Word appears under BOTH roots in /api/vocab/roots/ and /api/vocab/words/?root=...
        res_roots = self.client.get('/api/vocab/roots/')
        self.assertEqual(res_roots.status_code, status.HTTP_200_OK)
        roots_by_id = {r['id']: r for r in res_roots.data}
        self.assertIn(self.word2.id, [w['id'] for w in roots_by_id[metr_root.id]['words']])
        self.assertIn(self.word2.id, [w['id'] for w in roots_by_id[self.root.id]['words']])

        res_filter_chron = self.client.get(f'/api/vocab/words/?root={self.root.id}')
        self.assertEqual(sorted(w['id'] for w in res_filter_chron.data), sorted([self.word1.id, self.word2.id]))
        res_filter_metr = self.client.get(f'/api/vocab/words/?root={metr_root.id}')
        self.assertEqual([w['id'] for w in res_filter_metr.data], [self.word2.id])

        # StudyLog on multi-root word contributes to BOTH roots' mastery without inflating total_words
        StudyLog.objects.create(user=staff_user, item_type='WORD', word=self.word2, is_correct=True)
        res_stats = self.client.get('/api/vocab/stats/')
        self.assertEqual(res_stats.status_code, status.HTTP_200_OK)
        self.assertEqual(res_stats.data['total_words'], 2)
        self.assertEqual(res_stats.data['words_reviewed'], 1)
        mastery_by_id = {r['id']: r for r in res_stats.data['root_mastery']}
        self.assertEqual(mastery_by_id[metr_root.id]['mastered_words'], 1)
        self.assertEqual(mastery_by_id[metr_root.id]['attempts'], 1)
        self.assertEqual(mastery_by_id[self.root.id]['mastered_words'], 1)
        self.assertEqual(mastery_by_id[self.root.id]['attempts'], 1)

    def test_root_linked_affixes_strict_cross_link_and_inline_root_create(self):
        regular_user = User.objects.create_user(username='student_affix', password='pw')
        staff_user = User.objects.create_user(username='editor_affix', password='pw', is_staff=True)

        # Non-staff cannot create a root inline
        self.client.force_authenticate(user=regular_user)
        res_forbidden = self.client.post(
            '/api/vocab/roots/',
            {'morpheme': 'auto', 'language': 'Greek', 'core_meaning': 'self'},
            format='json',
        )
        self.assertEqual(res_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Staff can create roots inline
        self.client.force_authenticate(user=staff_user)
        res_create_auto = self.client.post(
            '/api/vocab/roots/',
            {'morpheme': 'auto', 'language': 'Greek', 'core_meaning': 'self'},
            format='json',
        )
        self.assertEqual(res_create_auto.status_code, status.HTTP_201_CREATED)
        auto_root_id = res_create_auto.data['id']

        res_create_graph = self.client.post(
            '/api/vocab/roots/',
            {'morpheme': 'graph', 'language': 'Greek', 'core_meaning': 'write'},
            format='json',
        )
        self.assertEqual(res_create_graph.status_code, status.HTTP_201_CREATED)
        graph_root_id = res_create_graph.data['id']

        # Link prefix_root and suffix_root on word1
        res_link = self.client.patch(
            f'/api/vocab/words/{self.word1.id}/',
            {
                'prefix': 'auto- (self)',
                'prefix_root': auto_root_id,
                'suffix': '-graph (write)',
                'suffix_root': graph_root_id,
            },
            format='json',
        )
        self.assertEqual(res_link.status_code, status.HTTP_200_OK)
        self.assertEqual(res_link.data['prefix_root'], auto_root_id)
        self.assertEqual(res_link.data['prefix_root_details']['morpheme'], 'auto')
        self.assertEqual(res_link.data['suffix_root'], graph_root_id)
        self.assertEqual(res_link.data['suffix_root_details']['morpheme'], 'graph')

        # Strictly clickable cross-link: word1 must NOT appear in auto or graph word families or mastery stats
        res_roots = self.client.get('/api/vocab/roots/')
        roots_by_id = {r['id']: r for r in res_roots.data}
        self.assertEqual(roots_by_id[auto_root_id]['words'], [])
        self.assertEqual(roots_by_id[graph_root_id]['words'], [])

        res_stats = self.client.get('/api/vocab/stats/')
        mastery_by_id = {r['id']: r for r in res_stats.data['root_mastery']}
        self.assertEqual(mastery_by_id[auto_root_id]['total_words'], 0)
        self.assertEqual(mastery_by_id[graph_root_id]['total_words'], 0)

        # Round-trip export + import preserves extra_roots, prefix_root, suffix_root, and review
        metr_root = Root.objects.create(morpheme='metr', language='Greek', core_meaning='measure')
        self.client.patch(
            f'/api/vocab/words/{self.word1.id}/',
            {'roots': [self.root.id, metr_root.id]},
            format='json',
        )
        with tempfile.TemporaryDirectory() as tmpdir:
            out_path = os.path.join(tmpdir, 'seed_multi.json')
            call_command('export_vocab_seed', file=out_path)
            with open(out_path, 'r', encoding='utf-8') as f:
                exported = json.load(f)
            words_by_name = {w['word']: w for r in exported for w in r['words']}
            self.assertEqual(words_by_name['anachronism']['extra_roots'], ['metr'])
            self.assertEqual(words_by_name['anachronism']['prefix_root'], 'auto')
            self.assertEqual(words_by_name['anachronism']['suffix_root'], 'graph')

            # Reset word1 links and re-import from exported seed
            self.word1.prefix_root = None
            self.word1.suffix_root = None
            self.word1.save()
            self.word1.set_ordered_roots([self.root])
            call_command('import_vocab', file=out_path)
            self.word1.refresh_from_db()
            self.assertEqual([r.morpheme for r in self.word1.get_ordered_roots()], ['chron', 'metr'])
            self.assertEqual(self.word1.prefix_root.morpheme, 'auto')
            self.assertEqual(self.word1.suffix_root.morpheme, 'graph')

        # Switching prefix/suffix back to custom clears prefix_root/suffix_root
        res_custom = self.client.patch(
            f'/api/vocab/words/{self.word1.id}/',
            {
                'prefix': 'ana- (back)',
                'prefix_root': None,
                'suffix': '-ism (noun)',
                'suffix_root': None,
            },
            format='json',
        )
        self.assertEqual(res_custom.status_code, status.HTTP_200_OK)
        self.assertIsNone(res_custom.data['prefix_root'])
        self.assertIsNone(res_custom.data['suffix_root'])

    def test_vocab_catalog_normalized_payload_and_cache_invalidation(self):
        metr_root = Root.objects.create(
            morpheme='metr / meter',
            language='Greek',
            core_meaning='measure',
        )
        self.word1.set_ordered_roots([self.root, metr_root])
        self.word2.is_published = False
        self.word2.save()

        # Public catalog returns only published words and omits redundant nested *_details / root.words
        res_public = self.client.get('/api/vocab/catalog/')
        self.assertEqual(res_public.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_public.data['roots']), 2)
        self.assertNotIn('words', res_public.data['roots'][0])
        self.assertEqual([w['word'] for w in res_public.data['words']], ['anachronism'])

        w_data = res_public.data['words'][0]
        self.assertEqual(w_data['roots'], [self.root.id, metr_root.id])
        self.assertNotIn('root_details', w_data)
        self.assertNotIn('roots_details', w_data)
        self.assertNotIn('prefix_root_details', w_data)
        self.assertNotIn('suffix_root_details', w_data)

        # Even if a student passes include_unpublished=1, unpublished words remain hidden
        res_student_bypass = self.client.get('/api/vocab/catalog/?include_unpublished=1')
        self.assertEqual([w['word'] for w in res_student_bypass.data['words']], ['anachronism'])

        # Staff with include_unpublished=1 sees all words
        staff_user = User.objects.create_user(username='catalog_staff', password='pw', is_staff=True)
        self.client.force_authenticate(user=staff_user)
        res_staff = self.client.get('/api/vocab/catalog/?include_unpublished=1')
        self.assertEqual(sorted(w['word'] for w in res_staff.data['words']), ['anachronism', 'chronic'])

        # Warm roots & words caches, then mutate via API and confirm caches invalidate cleanly
        res_roots_before = self.client.get('/api/vocab/roots/')
        res_words_before = self.client.get('/api/vocab/words/')
        self.assertEqual([w['word'] for w in res_words_before.data], ['anachronism'])
        self.assertEqual(len(res_roots_before.data[0]['words']), 1)

        # Republish word2 via PATCH -> catalog, roots, and words caches all reflect the change
        res_patch = self.client.patch(
            f'/api/vocab/words/{self.word2.id}/',
            {'is_published': True, 'definition': 'Updated chronic definition.'},
            format='json',
        )
        self.assertEqual(res_patch.status_code, status.HTTP_200_OK)

        self.client.force_authenticate(user=None)
        res_catalog_after = self.client.get('/api/vocab/catalog/')
        self.assertEqual(sorted(w['word'] for w in res_catalog_after.data['words']), ['anachronism', 'chronic'])
        words_by_id = {w['id']: w for w in res_catalog_after.data['words']}
        self.assertEqual(words_by_id[self.word2.id]['definition'], 'Updated chronic definition.')

        res_words_after = self.client.get('/api/vocab/words/')
        self.assertEqual(sorted(w['word'] for w in res_words_after.data), ['anachronism', 'chronic'])

        res_roots_after = self.client.get('/api/vocab/roots/')
        roots_by_id = {r['id']: r for r in res_roots_after.data}
        self.assertEqual(sorted(w['word'] for w in roots_by_id[self.root.id]['words']), ['anachronism', 'chronic'])

    def test_vocab_catalog_gzip_compression(self):
        res_plain = self.client.get('/api/vocab/catalog/')
        self.assertEqual(res_plain.status_code, status.HTTP_200_OK)
        self.assertIsNone(res_plain.headers.get('Content-Encoding'))

        res_gzip = self.client.get('/api/vocab/catalog/', HTTP_ACCEPT_ENCODING='gzip, deflate')
        self.assertEqual(res_gzip.status_code, status.HTTP_200_OK)
        self.assertEqual(res_gzip.headers.get('Content-Encoding'), 'gzip')
        self.assertIn('Accept-Encoding', res_gzip.headers.get('Vary', ''))

        decompressed = json.loads(gzip.decompress(res_gzip.content).decode('utf-8'))
        self.assertEqual(decompressed, res_plain.json())

    def test_inline_root_update_and_cache_invalidation(self):
        regular_user = User.objects.create_user(username='student_root_edit', password='pw')
        staff_user = User.objects.create_user(username='editor_root_edit', password='pw', is_staff=True)

        # Warm roots and catalog caches
        self.client.get('/api/vocab/roots/')
        self.client.get('/api/vocab/catalog/')

        # Non-staff cannot edit a root
        self.client.force_authenticate(user=regular_user)
        res_forbidden = self.client.patch(
            f'/api/vocab/roots/{self.root.id}/',
            {'core_meaning': 'hacked'},
            format='json',
        )
        self.assertEqual(res_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Staff can update all root fields via PATCH
        self.client.force_authenticate(user=staff_user)
        res_update = self.client.patch(
            f'/api/vocab/roots/{self.root.id}/',
            {
                'morpheme': 'chron / chrono',
                'language': 'Greek / Latin',
                'core_meaning': 'time, duration',
                'mnemonic': 'Think of a chronograph measuring time',
                'thematic_cluster': 'Quantity & Relation',
                'sat_tier': 'Tier 1 High-Yield',
            },
            format='json',
        )
        self.assertEqual(res_update.status_code, status.HTTP_200_OK)
        self.assertEqual(res_update.data['morpheme'], 'chron / chrono')
        self.assertEqual(res_update.data['language'], 'Greek / Latin')
        self.assertEqual(res_update.data['core_meaning'], 'time, duration')
        self.assertEqual(res_update.data['mnemonic'], 'Think of a chronograph measuring time')
        self.assertEqual(res_update.data['thematic_cluster'], 'Quantity & Relation')
        self.assertEqual(res_update.data['sat_tier'], 'Tier 1 High-Yield')

        # Cached roots and catalog endpoints reflect the updated root immediately
        self.client.force_authenticate(user=None)
        res_roots_after = self.client.get('/api/vocab/roots/')
        roots_by_id = {r['id']: r for r in res_roots_after.data}
        self.assertEqual(roots_by_id[self.root.id]['morpheme'], 'chron / chrono')
        self.assertEqual(roots_by_id[self.root.id]['core_meaning'], 'time, duration')

        res_catalog_after = self.client.get('/api/vocab/catalog/')
        catalog_roots_by_id = {r['id']: r for r in res_catalog_after.data['roots']}
        self.assertEqual(catalog_roots_by_id[self.root.id]['morpheme'], 'chron / chrono')
        self.assertEqual(catalog_roots_by_id[self.root.id]['mnemonic'], 'Think of a chronograph measuring time')
