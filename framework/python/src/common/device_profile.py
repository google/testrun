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
"""Helpers for validating and filtering device profile questionnaire answers."""

from common import logger

LOGGER = logger.get_logger('device_profile')

_DISALLOWED_TEXT_CHARS = ('"', '\\')


def _is_answered(answer) -> bool:
  """Returns True if an answer has a non-empty value."""
  if answer is None:
    return False
  if isinstance(answer, str):
    return bool(answer.strip())
  if isinstance(answer, list):
    return len(answer) > 0
  return True


def _build_question_maps(format_data, additional_info):
  """Builds lookup maps for schema questions by ID and answers by question."""
  questions_by_id = {
      item['id']: item['question']
      for item in format_data
      if isinstance(item, dict) and 'id' in item and 'question' in item
  }
  current_answers = additional_info if isinstance(additional_info, list) else []
  answers_by_question = {
      entry.get('question'): entry.get('answer')
      for entry in current_answers
      if isinstance(entry, dict) and entry.get('question') is not None
  }
  return questions_by_id, answers_by_question


def is_question_applicable(item, answers_by_question, questions_by_id) -> bool:
  """Returns True if a question's dependency condition (if any) is satisfied."""
  depends_on = item.get('depends_on')
  if not depends_on:
    return True

  parent_question = None
  if 'question_id' in depends_on:
    parent_question = questions_by_id.get(depends_on['question_id'])
  elif 'question' in depends_on:
    parent_question = depends_on['question']

  if not parent_question:
    return False

  return answers_by_question.get(parent_question) == depends_on.get('answer')


def get_missing_required_answers(format_data, additional_info) -> list[str]:
  """Returns required applicable questions missing a non-empty answer."""
  questions_by_id, answers_by_question = _build_question_maps(
      format_data, additional_info
  )
  missing_answers = []

  for item in format_data:
    if item.get('validation', {}).get('required') is not True:
      continue
    if not is_question_applicable(item, answers_by_question, questions_by_id):
      continue
    question_text = item['question']
    if not _is_answered(answers_by_question.get(question_text)):
      missing_answers.append(question_text)

  return missing_answers


def sanitize_additional_info(format_data, additional_info):
  """Drops answers for conditional questions whose dependency is not met."""
  if not isinstance(additional_info, list):
    return additional_info

  questions_by_id, answers_by_question = _build_question_maps(
      format_data, additional_info
  )
  format_by_question = {
      item['question']: item
      for item in format_data
      if isinstance(item, dict) and 'question' in item
  }

  sanitized = []
  for entry in additional_info:
    if not isinstance(entry, dict):
      continue
    question_text = entry.get('question')
    format_item = format_by_question.get(question_text)
    if (
        format_item is not None
        and format_item.get('depends_on')
        and not is_question_applicable(
            format_item, answers_by_question, questions_by_id
        )
    ):
      continue
    sanitized.append(entry)

  return sanitized


def validate_additional_info(format_data, additional_info) -> bool:
  """Validates device profile answers against schema constraints."""
  if not isinstance(additional_info, list):
    LOGGER.error('additional_info must be a list')
    return False

  for entry in additional_info:
    if not isinstance(entry, dict) or 'question' not in entry:
      LOGGER.error('Invalid entry in additional_info')
      return False

  questions_by_id, answers_by_question = _build_question_maps(
      format_data, additional_info
  )

  for item in format_data:
    question_text = item.get('question')
    if not question_text:
      continue

    applicable = is_question_applicable(
        item, answers_by_question, questions_by_id
    )
    if not applicable:
      continue

    validation = item.get('validation') or {}
    answer = answers_by_question.get(question_text)

    if item.get('depends_on') and validation.get('required') is True:
      if not _is_answered(answer):
        LOGGER.error(
            f'Missing required dependent answer for question: {question_text}'
        )
        return False

    if question_text not in answers_by_question:
      continue

    question_type = item.get('type')
    if question_type in ('text', 'text-long'):
      if answer is not None and not isinstance(answer, str):
        LOGGER.error(f'Answer must be a string for question: {question_text}')
        return False
      if isinstance(answer, str):
        max_len = validation.get('max')
        if max_len is not None and len(answer) > int(max_len):
          LOGGER.error(
              f'Answer exceeds max length {max_len} for question: '
              f'{question_text}'
          )
          return False
        if any(char in answer for char in _DISALLOWED_TEXT_CHARS):
          LOGGER.error(
              f'Answer contains disallowed characters for question: '
              f'{question_text}'
          )
          return False
    elif question_type == 'select' and _is_answered(answer):
      options = item.get('options', [])
      valid_options = {
          opt['text'] if isinstance(opt, dict) else opt for opt in options
      }
      if valid_options and answer not in valid_options:
        LOGGER.error(
            f'Invalid option "{answer}" for question: {question_text}'
        )
        return False

  return True
