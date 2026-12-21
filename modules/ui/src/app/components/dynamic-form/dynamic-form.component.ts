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
import {
  ChangeDetectorRef,
  Component,
  HostListener,
  inject,
  Input,
  OnDestroy,
  OnInit,
  Renderer2,
  viewChildren,
  ViewEncapsulation,
} from '@angular/core';
import {
  FormControlType,
  getDependencyIndex,
  isQuestionVisible,
  OptionType,
  QuestionFormat,
  Validation,
} from '../../model/question';
import {
  AbstractControl,
  ControlContainer,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import {
  MatError,
  MatFormField,
  MatOption,
  MatSelectModule,
} from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { CommonModule } from '@angular/common';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { TextFieldModule } from '@angular/cdk/text-field';
import { ProfileValidators } from '../../pages/risk-assessment/profile-form/profile.validators';
import { DomSanitizer } from '@angular/platform-browser';
import { Subject } from 'rxjs/internal/Subject';
import { takeUntil } from 'rxjs/internal/operators/takeUntil';
@Component({
  selector: 'app-dynamic-form',

  imports: [
    MatFormField,
    MatOption,
    MatButtonModule,
    CommonModule,
    ReactiveFormsModule,
    MatInputModule,
    MatError,
    MatFormFieldModule,
    MatSelectModule,
    MatCheckboxModule,
    TextFieldModule,
  ],
  viewProviders: [
    {
      provide: ControlContainer,
      useFactory: () => inject(ControlContainer, { skipSelf: true }),
    },
  ],
  templateUrl: './dynamic-form.component.html',
  styleUrl: './dynamic-form.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class DynamicFormComponent implements OnInit, OnDestroy {
  readonly formFields = viewChildren(MatFormField);

  private fb = inject(FormBuilder);
  private cdr = inject(ChangeDetectorRef);
  private profileValidators = inject(ProfileValidators);
  private domSanitizer = inject(DomSanitizer);
  private renderer = inject(Renderer2);
  private destroy$: Subject<boolean> = new Subject<boolean>();
  private dependenciesDestroy$: Subject<void> = new Subject<void>();

  public readonly FormControlType = FormControlType;

  @Input() format: QuestionFormat[] = [];
  @Input() optionKey: string | undefined;
  @HostListener('window:resize')
  onResize() {
    this.adjustSubscriptWrapperHeights();
  }

  parentContainer = inject(ControlContainer);
  get formGroup() {
    return this.parentContainer.control as FormGroup;
  }
  getControl(name: string | number) {
    return this.formGroup.get(name.toString()) as AbstractControl;
  }

  getFormGroup(name: string | number): FormGroup {
    return this.formGroup?.controls[name] as FormGroup;
  }

  public markSectionAsDirty(
    optionIndex: number,
    optionLength: number,
    formControlName: string
  ) {
    if (optionIndex === optionLength - 1) {
      this.getControl(formControlName).markAsDirty({
        onlySelf: true,
      });
    }
  }

  ngOnInit() {
    this.createProfileForm(this.format);
  }

  ngOnDestroy() {
    this.dependenciesDestroy$.next();
    this.dependenciesDestroy$.complete();
    this.destroy$.next(true);
    this.destroy$.unsubscribe();
  }

  isQuestionVisible(question: QuestionFormat): boolean {
    return isQuestionVisible(
      this.format,
      question,
      index => this.getControl(index)?.value
    );
  }

  createProfileForm(questions: QuestionFormat[]) {
    questions.forEach((question, index) => {
      if (this.formGroup.get(index.toString())) {
        return;
      }
      if (question.type === FormControlType.SELECT_MULTIPLE) {
        const multiSelect = this.getMultiSelectGroup(question);
        this.formGroup.addControl(index.toString(), multiSelect);
        const noneKey = this.getNoneOptionIndex(question.options);
        if (noneKey !== null) {
          this.applyNoneLogic(multiSelect, noneKey.toString());
        }
      } else {
        const validators = this.getValidators(
          question.type,
          question.validation
        );
        this.formGroup.addControl(
          index.toString(),
          new FormControl(question.default || '', validators)
        );
      }
    });
    this.setupDependencies(questions);
  }

  getValidators(type: FormControlType, validation?: Validation): ValidatorFn[] {
    const validators: ValidatorFn[] = [];
    if (validation) {
      if (validation.required) {
        // Validators.required lets Angular Material expose the required state
        // to assistive technology (`required`, `aria-required`);
        // textRequired() also rejects whitespace-only answers.
        validators.push(
          Validators.required,
          this.profileValidators.textRequired()
        );
      }
      if (validation.max) {
        validators.push(Validators.maxLength(Number(validation.max)));
      }
      if (type === FormControlType.EMAIL_MULTIPLE) {
        validators.push(this.profileValidators.emailStringFormat());
      }
      if (type === FormControlType.TEXT || type === FormControlType.TEXTAREA) {
        validators.push(this.profileValidators.textFormat());
      }
    }
    return validators;
  }

  getMultiSelectGroup(question: QuestionFormat): FormGroup {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const group: any = {};
    question.options?.forEach((option, index) => {
      group[index] = false;
    });
    return this.fb.group(group, {
      validators: question.validation?.required
        ? [this.profileValidators.multiSelectRequired]
        : [],
    });
  }

  getOptionValue(option: OptionType) {
    if (this.optionKey && typeof option === 'object') {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (option as any)[this.optionKey];
    }
    return option;
  }

  getSanitizedOptionValue(option: OptionType) {
    return this.domSanitizer.bypassSecurityTrustHtml(
      this.getOptionValue(option)
    );
  }

  adjustSubscriptWrapperHeights(): void {
    this.formFields().forEach(formField => {
      const matFormField = formField._elementRef.nativeElement;
      if (matFormField) {
        const subscriptWrapper = matFormField.querySelector(
          '.mat-mdc-form-field-subscript-wrapper'
        ) as HTMLElement;
        const hint = matFormField.querySelector(
          '.mat-mdc-form-field-hint'
        ) as HTMLElement;
        if (subscriptWrapper && hint) {
          this.renderer.setStyle(
            subscriptWrapper,
            'height',
            `${hint.offsetHeight}px`
          );
        }
      }
    });
  }

  private setupDependencies(questions: QuestionFormat[]) {
    this.dependenciesDestroy$.next();
    questions.forEach((question, index) => {
      if (!question.depends_on) {
        return;
      }
      const parentIndex = getDependencyIndex(questions, question);
      if (parentIndex === -1) {
        this.syncDependentControl(question, index, false);
        return;
      }
      const parentControl = this.getControl(parentIndex);
      if (!parentControl) {
        this.syncDependentControl(question, index, false);
        return;
      }
      this.syncDependentControl(
        question,
        index,
        parentControl.value === question.depends_on.answer
      );
      parentControl.valueChanges
        .pipe(takeUntil(this.dependenciesDestroy$), takeUntil(this.destroy$))
        .subscribe(parentValue => {
          this.syncDependentControl(
            question,
            index,
            parentValue === question.depends_on?.answer
          );
        });
    });
  }

  private syncDependentControl(
    question: QuestionFormat,
    index: number,
    isVisible: boolean
  ) {
    const childControl = this.getControl(index);
    if (!childControl) {
      return;
    }

    if (isVisible) {
      if (question.type === FormControlType.SELECT_MULTIPLE) {
        childControl.setValidators(
          question.validation?.required
            ? [
                (control: AbstractControl) =>
                  this.profileValidators.multiSelectRequired(
                    control as FormGroup
                  ),
              ]
            : []
        );
      } else {
        childControl.setValidators(
          this.getValidators(question.type, question.validation)
        );
      }
      childControl.updateValueAndValidity({ emitEvent: false });
    } else {
      childControl.clearValidators();
      if (question.type === FormControlType.SELECT_MULTIPLE) {
        const group = childControl as FormGroup;
        const resetValue: Record<string, boolean> = {};
        Object.keys(group.controls).forEach(key => {
          resetValue[key] = false;
        });
        group.setValue(resetValue, { emitEvent: false });
      } else if (childControl.value !== '') {
        childControl.setValue('', { emitEvent: false });
      }
      childControl.markAsPristine();
      childControl.markAsUntouched();
      childControl.updateValueAndValidity({ emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  private applyNoneLogic(control: FormGroup, noneKey: string) {
    let prevValue = { ...control.value };

    control.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(currValue => {
      const changedKey = Object.keys(currValue).find(
        key => currValue[key] === true && !prevValue[key]
      );

      if (changedKey === noneKey) {
        const newValue = { ...currValue };

        Object.keys(newValue).forEach(key => {
          if (key !== noneKey) {
            newValue[key] = false;
          }
        });

        control.setValue(newValue, { emitEvent: false });
      } else if (changedKey && currValue[noneKey] === true) {
        control.patchValue({ [noneKey]: false }, { emitEvent: false });
      }

      prevValue = { ...control.value };
    });
  }

  private getNoneOptionIndex(options: OptionType[] | undefined): number | null {
    if (!options) return null;
    const index = options.findIndex(option => {
      const value = this.getOptionValue(option);
      return typeof value === 'string' && value.toLowerCase().includes('none');
    });
    return index !== -1 ? index : null;
  }
}
