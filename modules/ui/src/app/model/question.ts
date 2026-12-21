/*
 * Copyright 2023 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
export interface Validation {
  required: boolean | undefined;
  max?: string;
}

export enum FormControlType {
  SELECT = 'select',
  TEXTAREA = 'text-long',
  EMAIL_MULTIPLE = 'email-multiple',
  SELECT_MULTIPLE = 'select-multiple',
  TEXT = 'text',
}

export interface QuestionDependency {
  question_id?: number;
  question?: string;
  answer: string;
}

export interface QuestionFormat {
  id?: number;
  question: string;
  type: FormControlType;
  description?: string;
  options?: OptionType[];
  default?: string;
  validation?: Validation;
  depends_on?: QuestionDependency;
}

export type OptionType = string | object;

export function getDependencyIndex(
  format: QuestionFormat[],
  question: QuestionFormat
): number {
  const dependency = question.depends_on;
  if (!dependency) {
    return -1;
  }
  if (dependency.question_id !== undefined) {
    return format.findIndex(item => item.id === dependency.question_id);
  }
  if (dependency.question !== undefined) {
    return format.findIndex(item => item.question === dependency.question);
  }
  return -1;
}

export function isQuestionVisible(
  format: QuestionFormat[],
  question: QuestionFormat,
  getAnswer: (index: number) => unknown
): boolean {
  const dependency = question.depends_on;
  if (!dependency) {
    return true;
  }
  const parentIndex = getDependencyIndex(format, question);
  if (parentIndex === -1) {
    return false;
  }
  return getAnswer(parentIndex) === dependency.answer;
}
