# Copyright 2026 Google LLC
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#    https://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
"""Device profile questionnaire schema and validation tests."""

import json
import os
import pytest

from common import device_profile

DNS_QUERIES_QUESTION = 'Does the device send DNS queries?'
DNS_INTERVAL_QUESTION = 'What is the DNS query interval?'

_SCHEMA_PATH = os.path.join(
    os.path.dirname(__file__),
    '..', '..', '..', 'resources', 'devices', 'device_profile.json'
)


@pytest.fixture(name='device_profile_schema')
def fixture_device_profile_schema():
  """Loads the production device_profile.json schema."""
  with open(_SCHEMA_PATH, 'r', encoding='utf-8') as f:
    return json.load(f)


def _base_answers(schema):
  """Returns valid answers for all non-DNS questions in the schema."""
  answers = []
  for item in schema:
    if item['question'] in (DNS_QUERIES_QUESTION, DNS_INTERVAL_QUESTION):
      continue
    answers.append({
        'question': item['question'],
        'answer': item['options'][0]['text'],
    })
  return answers


def test_schema_contains_dns_questions(device_profile_schema):
  by_question = {item['question']: item for item in device_profile_schema}

  assert DNS_QUERIES_QUESTION in by_question
  dns_q = by_question[DNS_QUERIES_QUESTION]
  assert dns_q['type'] == 'select'
  assert dns_q['validation']['required'] is True
  assert [opt['text'] for opt in dns_q['options']] == ['Yes', 'No']

  assert DNS_INTERVAL_QUESTION in by_question
  interval_q = by_question[DNS_INTERVAL_QUESTION]
  assert interval_q['type'] == 'text'
  assert interval_q['validation']['required'] is True
  assert interval_q['depends_on'] == {
      'question_id': dns_q['id'],
      'answer': 'Yes',
  }


def test_missing_answers_legacy_device_requires_dns_question_only(
    device_profile_schema,
):
  answers = _base_answers(device_profile_schema)
  missing = device_profile.get_missing_required_answers(
      device_profile_schema, answers
  )
  assert missing == [DNS_QUERIES_QUESTION]


def test_missing_answers_when_dns_is_no(device_profile_schema):
  answers = _base_answers(device_profile_schema) + [
      {'question': DNS_QUERIES_QUESTION, 'answer': 'No'},
  ]
  missing = device_profile.get_missing_required_answers(
      device_profile_schema, answers
  )
  assert missing == []


def test_missing_answers_when_dns_is_yes_and_interval_present(
    device_profile_schema,
):
  answers = _base_answers(device_profile_schema) + [
      {'question': DNS_QUERIES_QUESTION, 'answer': 'Yes'},
      {'question': DNS_INTERVAL_QUESTION, 'answer': '60 seconds'},
  ]
  missing = device_profile.get_missing_required_answers(
      device_profile_schema, answers
  )
  assert missing == []


@pytest.mark.parametrize('interval_entry', [
    None,
    {'question': DNS_INTERVAL_QUESTION, 'answer': ''},
    {'question': DNS_INTERVAL_QUESTION, 'answer': '   '},
])
def test_missing_answers_when_dns_is_yes_and_interval_missing_or_blank(
    device_profile_schema, interval_entry
):
  answers = _base_answers(device_profile_schema) + [
      {'question': DNS_QUERIES_QUESTION, 'answer': 'Yes'},
  ]
  if interval_entry is not None:
    answers.append(interval_entry)

  missing = device_profile.get_missing_required_answers(
      device_profile_schema, answers
  )
  assert missing == [DNS_INTERVAL_QUESTION]


def test_validate_additional_info_valid_cases(device_profile_schema):
  answers_yes = _base_answers(device_profile_schema) + [
      {'question': DNS_QUERIES_QUESTION, 'answer': 'Yes'},
      {'question': DNS_INTERVAL_QUESTION, 'answer': '5 minutes'},
  ]
  assert device_profile.validate_additional_info(
      device_profile_schema, answers_yes
  ) is True

  answers_no = _base_answers(device_profile_schema) + [
      {'question': DNS_QUERIES_QUESTION, 'answer': 'No'},
  ]
  assert device_profile.validate_additional_info(
      device_profile_schema, answers_no
  ) is True


def test_validate_additional_info_rejects_missing_interval_when_dns_yes(
    device_profile_schema,
):
  answers = _base_answers(device_profile_schema) + [
      {'question': DNS_QUERIES_QUESTION, 'answer': 'Yes'},
  ]
  assert device_profile.validate_additional_info(
      device_profile_schema, answers
  ) is False


@pytest.mark.parametrize('bad_interval', [
    '',
    '   ',
    'a' * 129,
    '60 "seconds"',
    '60\\seconds',
    60,
])
def test_validate_additional_info_rejects_invalid_interval(
    device_profile_schema, bad_interval
):
  answers = _base_answers(device_profile_schema) + [
      {'question': DNS_QUERIES_QUESTION, 'answer': 'Yes'},
      {'question': DNS_INTERVAL_QUESTION, 'answer': bad_interval},
  ]
  assert device_profile.validate_additional_info(
      device_profile_schema, answers
  ) is False


def test_validate_additional_info_rejects_invalid_dns_option(
    device_profile_schema,
):
  answers = _base_answers(device_profile_schema) + [
      {'question': DNS_QUERIES_QUESTION, 'answer': 'Maybe'},
  ]
  assert device_profile.validate_additional_info(
      device_profile_schema, answers
  ) is False


def test_sanitize_additional_info_strips_interval_when_dns_no(
    device_profile_schema,
):
  answers = _base_answers(device_profile_schema) + [
      {'question': DNS_QUERIES_QUESTION, 'answer': 'No'},
      {'question': DNS_INTERVAL_QUESTION, 'answer': '60 seconds'},
  ]
  sanitized = device_profile.sanitize_additional_info(
      device_profile_schema, answers
  )
  questions = [entry['question'] for entry in sanitized]
  assert DNS_QUERIES_QUESTION in questions
  assert DNS_INTERVAL_QUESTION not in questions


def test_sanitize_additional_info_keeps_interval_when_dns_yes(
    device_profile_schema,
):
  answers = _base_answers(device_profile_schema) + [
      {'question': DNS_QUERIES_QUESTION, 'answer': 'Yes'},
      {'question': DNS_INTERVAL_QUESTION, 'answer': '60 seconds'},
  ]
  sanitized = device_profile.sanitize_additional_info(
      device_profile_schema, answers
  )
  assert sanitized == answers
