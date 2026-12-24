/**
 * Copyright 2026 Google LLC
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
import { LiveAnnouncer } from '@angular/cdk/a11y';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import {
  AbstractControl,
  FormGroup,
  ReactiveFormsModule,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelect, MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  SystemTestModulesConfig,
  TestModuleSettingDefault,
} from '../../../../model/setting';
import {
  TEST_MODULE_BASE_TIMEOUT_OPTIONS,
  TEST_MODULE_DEFAULTS,
  isValidModuleTimeout,
  resolveModuleLogLevel,
  resolveModuleTimeout,
} from '../../general-settings.store';

@Component({
  selector: 'app-test-modules-settings',
  templateUrl: './test-modules-settings.component.html',
  styleUrls: ['./test-modules-settings.component.scss'],
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
    MatTooltipModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TestModulesSettingsComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly liveAnnouncer = inject(LiveAnnouncer);
  private readonly heading =
    viewChild<ElementRef<HTMLElement>>('sectionHeading');
  private readonly editedByModule = new Map<string, boolean>();

  readonly testModulesForm = input.required<FormGroup>();
  readonly savedTestModules = input<SystemTestModulesConfig | undefined>(
    undefined
  );
  readonly logLevelOptions = input<{ [key: string]: string }>({});

  readonly modules = TEST_MODULE_DEFAULTS;
  readonly resetAllTooltip =
    "Resets all module log levels back to the application default log level. Resets each module's timeout back to its built-in default value (set per module).";
  readonly logLevelTooltip = 'How much detail each module writes to its log';
  readonly timeoutTooltip = 'Maximum time in seconds a module may run';
  readonly logLevelKeys = computed(() => Object.keys(this.logLevelOptions()));

  constructor() {
    effect(onCleanup => {
      const form = this.testModulesForm();
      const subscription = form.events.subscribe(() => {
        this.cdr.markForCheck();
      });
      onCleanup(() => subscription.unsubscribe());
    });
    effect(() => {
      this.testModulesForm();
      this.savedTestModules();
      this.syncEditedSnapshot();
    });
  }

  get isDisabled(): boolean {
    return this.testModulesForm().disabled;
  }

  get hasAnyNonDefault(): boolean {
    return this.modules.some(
      mod => this.isLogLevelNonDefault(mod) || this.isTimeoutNonDefault(mod)
    );
  }

  getLogLevelValue(mod: TestModuleSettingDefault): string {
    const value = this.getFieldControl(mod.name, 'log_level')?.value;
    return typeof value === 'string' && value ? value : mod.logLevel;
  }

  getLogLevelDescription(level: string): string {
    return this.logLevelOptions()[level] ?? '';
  }

  getTimeoutValue(mod: TestModuleSettingDefault): number {
    const value = this.getFieldControl(mod.name, 'timeout')?.value;
    return typeof value === 'number' && Number.isFinite(value)
      ? value
      : mod.timeout;
  }

  getTimeoutOptionTag(
    mod: TestModuleSettingDefault,
    value: number
  ): string | null {
    if (value === mod.timeout) {
      return 'Default';
    }
    if (value === mod.minTimeout) {
      return 'Min';
    }
    if (value === mod.maxTimeout) {
      return 'Max';
    }
    return null;
  }

  isLogLevelNonDefault(mod: TestModuleSettingDefault): boolean {
    const control = this.getFieldControl(mod.name, 'log_level');
    return control !== null && control.value !== mod.logLevel;
  }

  isTimeoutNonDefault(mod: TestModuleSettingDefault): boolean {
    const control = this.getFieldControl(mod.name, 'timeout');
    return control !== null && control.value !== mod.timeout;
  }

  isLogLevelEdited(mod: TestModuleSettingDefault): boolean {
    const control = this.getFieldControl(mod.name, 'log_level');
    if (control === null) {
      return false;
    }
    const saved = resolveModuleLogLevel(
      this.savedTestModules()?.[mod.name]?.log_level,
      mod.logLevel
    );
    return control.value !== saved;
  }

  isTimeoutEdited(mod: TestModuleSettingDefault): boolean {
    const control = this.getFieldControl(mod.name, 'timeout');
    if (control === null) {
      return false;
    }
    const saved = resolveModuleTimeout(
      this.savedTestModules()?.[mod.name]?.timeout,
      mod.timeout
    );
    return control.value !== saved;
  }

  isModuleEdited(mod: TestModuleSettingDefault): boolean {
    return this.isLogLevelEdited(mod) || this.isTimeoutEdited(mod);
  }

  getTimeoutOptions(mod: TestModuleSettingDefault): readonly number[] {
    const baseOptions = TEST_MODULE_BASE_TIMEOUT_OPTIONS.get(mod.name) ?? [];
    const current = this.getFieldControl(mod.name, 'timeout')?.value;
    const saved = this.savedTestModules()?.[mod.name]?.timeout;
    const hasCustomCurrent =
      isValidModuleTimeout(current) && !baseOptions.includes(current);
    const hasCustomSaved =
      isValidModuleTimeout(saved) && !baseOptions.includes(saved);

    if (!hasCustomCurrent && !hasCustomSaved) {
      return baseOptions;
    }

    const values = new Set<number>(baseOptions);
    if (hasCustomCurrent) {
      values.add(current);
    }
    if (hasCustomSaved) {
      values.add(saved);
    }
    return Array.from(values).sort((a, b) => a - b);
  }

  onModuleSelectionChange(mod: TestModuleSettingDefault): void {
    const isEdited = this.isModuleEdited(mod);
    const wasEdited = this.editedByModule.get(mod.name) ?? false;
    this.editedByModule.set(mod.name, isEdited);
    if (isEdited !== wasEdited) {
      this.liveAnnouncer.announce(
        isEdited
          ? `${mod.name} marked as edited.`
          : `${mod.name} is no longer edited.`,
        'polite'
      );
    }
  }

  resetLogLevel(
    mod: TestModuleSettingDefault,
    trigger: EventTarget | null,
    select: MatSelect
  ): void {
    this.resetField(mod, 'log_level', mod.logLevel, trigger, select);
  }

  resetTimeout(
    mod: TestModuleSettingDefault,
    trigger: EventTarget | null,
    select: MatSelect
  ): void {
    this.resetField(mod, 'timeout', mod.timeout, trigger, select);
  }

  resetAllToDefaults(trigger: EventTarget | null): void {
    if (this.isDisabled || !this.hasAnyNonDefault) {
      return;
    }
    for (const mod of this.modules) {
      const logControl = this.getFieldControl(mod.name, 'log_level');
      if (logControl && logControl.value !== mod.logLevel) {
        logControl.setValue(mod.logLevel);
        logControl.markAsDirty();
      }
      const timeoutControl = this.getFieldControl(mod.name, 'timeout');
      if (timeoutControl && timeoutControl.value !== mod.timeout) {
        timeoutControl.setValue(mod.timeout);
        timeoutControl.markAsDirty();
      }
    }
    this.syncEditedSnapshot();
    this.liveAnnouncer.announce(
      'All test modules reset to defaults.',
      'polite'
    );
    if (trigger instanceof HTMLElement && document.activeElement === trigger) {
      this.heading()?.nativeElement.focus();
    }
  }

  private resetField(
    mod: TestModuleSettingDefault,
    field: 'log_level' | 'timeout',
    defaultValue: string | number,
    trigger: EventTarget | null,
    select: MatSelect
  ): void {
    const control = this.getFieldControl(mod.name, field);
    if (!control || control.disabled || control.value === defaultValue) {
      return;
    }
    control.setValue(defaultValue);
    control.markAsDirty();
    this.editedByModule.set(mod.name, this.isModuleEdited(mod));
    const fieldLabel = field === 'log_level' ? 'log level' : 'timeout';
    const valueLabel =
      field === 'timeout' ? `${defaultValue} sec` : String(defaultValue);
    this.liveAnnouncer.announce(
      `${mod.name} ${fieldLabel} reset to ${valueLabel}.`,
      'polite'
    );
    if (trigger instanceof HTMLElement && document.activeElement === trigger) {
      select.focus();
    }
  }

  private syncEditedSnapshot(): void {
    for (const mod of this.modules) {
      this.editedByModule.set(mod.name, this.isModuleEdited(mod));
    }
  }

  private getFieldControl(
    moduleName: string,
    field: 'log_level' | 'timeout'
  ): AbstractControl | null {
    return this.testModulesForm().get([moduleName, field]);
  }
}
