/**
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
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DynamicFormComponent } from './dynamic-form.component';
import { Component, ViewEncapsulation, viewChild, inject } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
} from '@angular/forms';
import { PROFILE_FORM } from '../../mocks/profile.mock';
import { DEVICES_FORM } from '../../mocks/device.mock';
import { FormControlType, QuestionFormat } from '../../model/question';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

/**
 * Text of an element as exposed to assistive technology: `aria-hidden` content
 * is skipped, and a non-empty `aria-label` replaces the content it is set on.
 */
function accessibleText(element: Element): string {
  const textOf = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent ?? '';
    }
    if (
      !(node instanceof Element) ||
      node.getAttribute('aria-hidden') === 'true'
    ) {
      return '';
    }
    return (
      node.getAttribute('aria-label')?.trim() ||
      Array.from(node.childNodes, textOf).join('')
    );
  };
  return textOf(element).replace(/\s+/g, ' ').trim();
}

/** Text exposed for the elements an `aria-describedby`/`aria-labelledby` value references. */
function accessibleTextOfIdRefs(idRefs: string | null): string {
  return (idRefs ?? '')
    .split(/\s+/)
    .map(id => document.getElementById(id))
    .filter((element): element is HTMLElement => element !== null)
    .map(element => accessibleText(element))
    .join(' ');
}

@Component({
  template:
    '<form><app-dynamic-form #dynamicForm [format]="format"></app-dynamic-form></form>',
  standalone: false,
})
class DummyComponent {
  private readonly fb = inject(FormBuilder);

  readonly dynamicForm =
    viewChild.required<DynamicFormComponent>('dynamicForm');
  public testForm!: FormGroup;
  public format = PROFILE_FORM;
  constructor() {
    this.testForm = this.fb.group({
      test: [''],
    });
  }
}

describe('DynamicFormComponent', () => {
  let dummy: DummyComponent;
  let fixture: ComponentFixture<DummyComponent>;
  let compiled: HTMLElement;
  let component: DynamicFormComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DummyComponent],
      imports: [
        DynamicFormComponent,
        ReactiveFormsModule,
        FormsModule,
        NoopAnimationsModule,
      ],
    })
      .overrideComponent(DummyComponent, {
        set: { encapsulation: ViewEncapsulation.None },
      })
      .compileComponents();

    fixture = TestBed.createComponent(DummyComponent);

    dummy = fixture.componentInstance;
    compiled = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    component = dummy.dynamicForm();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  PROFILE_FORM.forEach((item, index) => {
    it(`should have form field with specific type"`, () => {
      const fields = compiled.querySelectorAll('.form-field');

      if (item.type === FormControlType.SELECT) {
        const select = fields[index].querySelector('mat-select');
        expect(select).toBeTruthy();
      } else if (item.type === FormControlType.SELECT_MULTIPLE) {
        const select = fields[index].querySelector('mat-checkbox');
        expect(select).toBeTruthy();
      } else if (item.type === FormControlType.TEXTAREA) {
        const input = fields[index]?.querySelector('textarea');
        expect(input).toBeTruthy();
      } else {
        const input = fields[index]?.querySelector('input');
        expect(input).toBeTruthy();
      }
    });

    it('should have label', () => {
      const labels = compiled.querySelectorAll('.field-label');

      const label = item.question;
      expect(accessibleText(labels[index])).toEqual(label);
    });

    it('should have hint', () => {
      const fields = compiled.querySelectorAll('.form-field');
      const hint = fields[index].querySelector('mat-hint');

      if (item.description) {
        expect(hint?.textContent?.trim()).toEqual(item.description);
      } else {
        expect(hint).toBeNull();
      }
    });

    if (item.type === FormControlType.SELECT) {
      describe('select', () => {
        it(`should have default value if provided`, () => {
          const fields = compiled.querySelectorAll('.form-field');
          const select = fields[index].querySelector('mat-select');
          expect(select?.textContent?.trim()).toEqual(item.default || '');
        });

        it('should have "required" error when field is not filled', () => {
          const fields = compiled.querySelectorAll('.form-field');

          component.getControl(index).setValue('');
          component.getControl(index).markAsTouched();

          fixture.detectChanges();

          const error = fields[index].querySelector('mat-error')?.innerHTML;

          expect(error).toContain('The field is required');
        });
      });
    }

    if (item.type === FormControlType.SELECT_MULTIPLE) {
      describe('select multiple', () => {
        it(`should mark form group as dirty while tab navigation`, () => {
          const fields = compiled.querySelectorAll('.form-field');
          const checkbox = fields[index].querySelector(
            '.field-select-checkbox:last-of-type mat-checkbox'
          );
          checkbox?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
          fixture.detectChanges();

          expect(component.getControl(index).dirty).toBeTrue();
        });
      });
    }

    if (
      item.type === FormControlType.TEXT ||
      item.type === FormControlType.TEXTAREA ||
      item.type === FormControlType.EMAIL_MULTIPLE
    ) {
      describe('text or text-long or email-multiple', () => {
        if (item.validation?.required) {
          it('should have "required" error when field is not filled', () => {
            const fields = compiled.querySelectorAll('.form-field');
            const input = fields[index].querySelector(
              '.mat-mdc-input-element'
            ) as HTMLInputElement;
            ['', '     '].forEach(value => {
              input.value = value;
              input.dispatchEvent(new Event('input'));
              component.getControl(index).markAsTouched();
              fixture.detectChanges();
              const errors = fields[index].querySelectorAll('mat-error');
              let hasError = false;
              errors.forEach(error => {
                if (error.textContent === 'The field is required') {
                  hasError = true;
                }
              });

              expect(hasError).toBeTrue();
            });
          });
        }

        it('should have "invalid_format" error when field does not satisfy validation rules', () => {
          const fields = compiled.querySelectorAll('.form-field');
          const input: HTMLInputElement = fields[index].querySelector(
            '.mat-mdc-input-element'
          ) as HTMLInputElement;
          input.value = 'as\\\\\\\\\\""""""""';
          input.dispatchEvent(new Event('input'));
          component.getControl(index).markAsTouched();
          fixture.detectChanges();
          const result =
            item.type === FormControlType.EMAIL_MULTIPLE
              ? 'Please, check the email address. Valid e-mail can contain only latin letters, numbers, @ and . (dot).'
              : 'Please, check. “ and \\ are not allowed.';
          const errors = fields[index].querySelectorAll('mat-error');
          let hasError = false;
          errors.forEach(error => {
            if (error.textContent === result) {
              hasError = true;
            }
          });

          expect(hasError).toBeTrue();
        });

        if (item.validation?.max) {
          it('should have "maxlength" error when field is exceeding max length', () => {
            const fields = compiled.querySelectorAll('.form-field');
            const input: HTMLInputElement = fields[index].querySelector(
              '.mat-mdc-input-element'
            ) as HTMLInputElement;
            input.value =
              'very long value very long value very long value very long value very long value very long value very long value very long value very long value very long value';
            input.dispatchEvent(new Event('input'));
            component.getControl(index).markAsTouched();
            fixture.detectChanges();

            const errors = fields[index].querySelectorAll('mat-error');
            let hasError = false;
            errors.forEach(error => {
              if (
                error.textContent ===
                `The field must be a maximum of ${item.validation?.max} characters.`
              ) {
                hasError = true;
              }
            });
            expect(hasError).toBeTrue();
          });
        }
      });
    }
  });

  describe('adjustSubscriptWrapperHeights', () => {
    it('should set height for hint wrapper', () => {
      const hint = compiled.querySelector(
        '.mat-mdc-form-field-hint'
      ) as HTMLElement;
      const formFieldWithHint = hint.closest('mat-form-field');
      const wrapper = formFieldWithHint?.querySelector(
        '.mat-mdc-form-field-subscript-wrapper'
      ) as HTMLElement;

      expect(hint.offsetHeight).toBeGreaterThan(0);
      component.adjustSubscriptWrapperHeights();

      expect(wrapper?.style.height).toEqual(`${hint.offsetHeight}px`);
      expect(wrapper?.clientHeight).toEqual(hint.offsetHeight);
    });
  });

  describe('required questions', () => {
    const OPTIONAL_QUESTIONS: QuestionFormat[] = [
      {
        question: 'Is the device installed outdoors?',
        type: FormControlType.SELECT,
        options: ['Yes', 'No'],
        validation: { required: false },
      },
      { question: 'Additional comments', type: FormControlType.TEXTAREA },
    ];
    const FORMAT = [...PROFILE_FORM, ...OPTIONAL_QUESTIONS];

    beforeEach(() => {
      // Adds controls for the optional questions; existing controls are kept.
      component.createProfileForm(FORMAT);
      dummy.format = FORMAT;
      fixture.detectChanges();
    });

    it('should mark only required questions with an asterisk hidden from assistive technology', () => {
      const labels = compiled.querySelectorAll('.field-label');

      expect(labels.length).toBe(FORMAT.length);
      FORMAT.forEach((item, index) => {
        const marker = labels[index].querySelector('.field-required-marker');

        if (item.validation?.required) {
          expect(marker?.textContent?.trim())
            .withContext(item.question)
            .toBe('*');
          expect(marker?.getAttribute('aria-hidden'))
            .withContext(item.question)
            .toBe('true');
        } else {
          expect(marker).withContext(item.question).toBeNull();
        }
        expect(accessibleText(labels[index])).toBe(item.question);
      });
    });

    it('should expose only required inputs and dropdowns as required', () => {
      FORMAT.forEach((item, index) => {
        if (item.type === FormControlType.SELECT_MULTIPLE) {
          return; // A checkbox group has no required state; its label has the marker.
        }
        const control = compiled.querySelector(
          `[id="${index}-group"]`
        ) as HTMLElement;
        const required = !!item.validation?.required;

        expect(control.getAttribute('aria-required'))
          .withContext(item.question)
          .toBe(String(required));
        if (
          control instanceof HTMLInputElement ||
          control instanceof HTMLTextAreaElement
        ) {
          expect(control.required).withContext(item.question).toBe(required);
        }
      });
    });
  });

  describe('required dropdown errors', () => {
    const REQUIRED_ERROR = 'The field is required';
    // Dropdown questions of the Devices page qualification form, all required.
    const DEVICE_QUESTIONS: QuestionFormat[] = DEVICES_FORM.map(question => ({
      ...question,
      validation: { required: true },
    }));
    const FORMAT = [...PROFILE_FORM, ...DEVICE_QUESTIONS];
    const DROPDOWNS = FORMAT.map(({ question, type }, index) => ({
      question,
      type,
      index,
    })).filter(({ type }) => type === FormControlType.SELECT);

    function getDropdown(index: number): HTMLElement {
      return compiled.querySelector(
        `mat-select[id="${index}-group"]`
      ) as HTMLElement;
    }

    beforeEach(async () => {
      component.optionKey = 'text'; // As DeviceQualificationFromComponent sets it.
      // Adds controls for the device questions; existing controls are kept.
      component.createProfileForm(FORMAT);
      dummy.format = FORMAT;
      fixture.detectChanges();

      // Leave every dropdown without choosing an option, as a user tabbing
      // past it does: MatSelect marks itself as touched on blur.
      DROPDOWNS.forEach(({ index }) => {
        const dropdown = getDropdown(index);
        dropdown.dispatchEvent(new FocusEvent('focus'));
        dropdown.dispatchEvent(new FocusEvent('blur'));
      });
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges(); // Material syncs aria-describedby after content is checked
    });

    it('should announce the error message, not the question, for every empty required dropdown', () => {
      expect(compiled.querySelectorAll('mat-select').length).toBe(
        DROPDOWNS.length
      );
      DROPDOWNS.forEach(({ index, question }) => {
        const alert = getDropdown(index)
          .closest('mat-form-field')
          ?.querySelector('mat-error [role="alert"]');

        expect(alert).withContext(question).not.toBeNull();
        expect(alert?.hasAttribute('aria-label'))
          .withContext(`${question} (aria-label hides the error text)`)
          .toBeFalse();
        expect(alert ? accessibleText(alert) : null)
          .withContext(question)
          .toBe(REQUIRED_ERROR);
      });
    });

    it('should describe every invalid dropdown by its error message instead of repeating its question', () => {
      DROPDOWNS.forEach(({ index, question }) => {
        const dropdown = getDropdown(index);

        expect(dropdown.getAttribute('aria-invalid'))
          .withContext(question)
          .toBe('true');
        expect(dropdown.getAttribute('aria-label'))
          .withContext(question)
          .toBe(question);
        expect(
          accessibleTextOfIdRefs(dropdown.getAttribute('aria-describedby'))
        )
          .withContext(question)
          .toBe(REQUIRED_ERROR);
      });
    });
  });

  describe('select multiple with "None of the above" option', () => {
    const multiSelectIndex = '5';

    beforeEach(() => {
      component.createProfileForm([
        ...PROFILE_FORM,
        {
          question: 'Which statements are true?',
          type: FormControlType.SELECT_MULTIPLE,
          options: ['Option 1', 'Option 2', 'None of the above'],
          validation: {
            required: true,
          },
        },
      ]);
      fixture.detectChanges();
    });

    it('should unselect "None of the above" when another option is selected after it', () => {
      const multiSelect = component.getFormGroup(multiSelectIndex);

      multiSelect.get('2')?.setValue(true);
      expect(multiSelect.value).toEqual({ 0: false, 1: false, 2: true });

      multiSelect.get('1')?.setValue(true);
      expect(multiSelect.value).toEqual({ 0: false, 1: true, 2: false });
    });

    it('should unselect other options when "None of the above" is selected, and unselect "None of the above" when another option is selected again', () => {
      const multiSelect = component.getFormGroup(multiSelectIndex);

      multiSelect.get('0')?.setValue(true);
      multiSelect.get('1')?.setValue(true);
      expect(multiSelect.value).toEqual({ 0: true, 1: true, 2: false });

      multiSelect.get('2')?.setValue(true);
      expect(multiSelect.value).toEqual({ 0: false, 1: false, 2: true });

      multiSelect.get('1')?.setValue(true);
      expect(multiSelect.value).toEqual({ 0: false, 1: true, 2: false });
    });

    it('should unselect "None of the above" when another option is selected after form reset', () => {
      const multiSelect = component.getFormGroup(multiSelectIndex);

      component.formGroup.reset();
      multiSelect.get('2')?.setValue(true);
      multiSelect.get('1')?.setValue(true);

      expect(multiSelect.get('1')?.value).toBeTrue();
      expect(multiSelect.get('2')?.value).toBeFalse();
    });

    it('should handle non-string option values without throwing an error', () => {
      expect(() =>
        component.createProfileForm([
          {
            question: 'Object options question',
            type: FormControlType.SELECT_MULTIPLE,
            options: [{ label: 'Option 1' }, { label: 'None of the above' }],
          },
        ])
      ).not.toThrow();
    });
  });

  describe('dependent questions', () => {
    const dnsQuestionIndex = PROFILE_FORM.length;
    const intervalQuestionIndex = PROFILE_FORM.length + 1;
    const DNS_QUESTIONS: QuestionFormat[] = [
      {
        id: 11,
        question: 'Does the device send DNS queries?',
        type: FormControlType.SELECT,
        options: [
          { id: 1, text: 'Yes' },
          { id: 2, text: 'No' },
        ],
        validation: { required: true },
      },
      {
        id: 12,
        question: 'What is the DNS query interval?',
        description: 'e.g., 60 seconds, 5 minutes',
        type: FormControlType.TEXT,
        validation: { required: true, max: '128' },
        depends_on: { question_id: 11, answer: 'Yes' },
      },
    ];
    const FORMAT = [...PROFILE_FORM, ...DNS_QUESTIONS];

    beforeEach(() => {
      component.optionKey = 'text';
      component.createProfileForm(FORMAT);
      dummy.format = FORMAT;
      fixture.detectChanges();
    });

    it('should hide and not require dependent question until parent matches', () => {
      expect(
        compiled.querySelector(`#field-label-${dnsQuestionIndex}`)
      ).not.toBeNull();
      expect(
        compiled.querySelector(`#field-label-${intervalQuestionIndex}`)
      ).toBeNull();
      expect(
        compiled.querySelector(`[id="${intervalQuestionIndex}-group"]`)
      ).toBeNull();

      const intervalControl = component.getControl(intervalQuestionIndex);
      expect(intervalControl.valid).toBeTrue();

      component.getControl(dnsQuestionIndex).setValue('No');
      fixture.detectChanges();

      expect(
        compiled.querySelector(`[id="${intervalQuestionIndex}-group"]`)
      ).toBeNull();
      expect(intervalControl.valid).toBeTrue();
    });

    it('should show and require dependent question when parent is "Yes"', () => {
      component.getControl(dnsQuestionIndex).setValue('Yes');
      fixture.detectChanges();

      const label = compiled.querySelector(
        `#field-label-${intervalQuestionIndex}`
      ) as HTMLLabelElement;
      const input = compiled.querySelector(
        `input[id="${intervalQuestionIndex}-group"]`
      ) as HTMLInputElement;
      const hint = input
        .closest('mat-form-field')
        ?.querySelector('mat-hint') as HTMLElement;

      expect(label).not.toBeNull();
      expect(accessibleText(label)).toBe('What is the DNS query interval?');
      expect(
        label
          .querySelector('.field-required-marker')
          ?.getAttribute('aria-hidden')
      ).toBe('true');
      expect(input).not.toBeNull();
      expect(input.required).toBeTrue();
      expect(input.getAttribute('aria-required')).toBe('true');
      expect(hint.textContent?.trim()).toBe('e.g., 60 seconds, 5 minutes');

      const intervalControl = component.getControl(intervalQuestionIndex);
      expect(intervalControl.invalid).toBeTrue();
      expect(intervalControl.hasError('required')).toBeTrue();

      intervalControl.setValue('   ');
      expect(intervalControl.hasError('required')).toBeTrue();

      intervalControl.setValue('60 seconds');
      expect(intervalControl.valid).toBeTrue();
    });

    it('should hide, clear, and remove validation from dependent question when parent changes to "No"', () => {
      const dnsControl = component.getControl(dnsQuestionIndex);
      const intervalControl = component.getControl(intervalQuestionIndex);

      dnsControl.setValue('Yes');
      intervalControl.setValue('5 minutes');
      intervalControl.markAsTouched();
      fixture.detectChanges();

      expect(
        compiled.querySelector(`input[id="${intervalQuestionIndex}-group"]`)
      ).not.toBeNull();

      dnsControl.setValue('No');
      fixture.detectChanges();

      expect(
        compiled.querySelector(`input[id="${intervalQuestionIndex}-group"]`)
      ).toBeNull();
      expect(intervalControl.value).toBe('');
      expect(intervalControl.valid).toBeTrue();
      expect(intervalControl.touched).toBeFalse();

      dnsControl.setValue('Yes');
      fixture.detectChanges();

      expect(intervalControl.value).toBe('');
      expect(intervalControl.invalid).toBeTrue();
      expect(intervalControl.touched).toBeFalse();
    });
  });
});
