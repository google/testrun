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
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder, FormGroup } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { By } from '@angular/platform-browser';
import { MatTooltip } from '@angular/material/tooltip';
import { TestModulesSettingsComponent } from './test-modules-settings.component';
import { LOG_LEVELS, TEST_MODULE_DEFAULTS } from '../../general-settings.store';

function createForm(fb: FormBuilder): FormGroup {
  const controls: Record<string, FormGroup> = {};
  for (const mod of TEST_MODULE_DEFAULTS) {
    controls[mod.name] = fb.group({
      log_level: [mod.logLevel],
      timeout: [mod.timeout],
    });
  }
  return fb.group({ test_modules: fb.group(controls) });
}

describe('TestModulesSettingsComponent', () => {
  let fixture: ComponentFixture<TestModulesSettingsComponent>;
  let component: TestModulesSettingsComponent;
  let compiled: HTMLElement;
  let parentForm: FormGroup;
  let testModulesForm: FormGroup;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TestModulesSettingsComponent,
        NoopAnimationsModule,
        MatIconTestingModule,
      ],
    }).compileComponents();

    const fb = TestBed.inject(FormBuilder);
    parentForm = createForm(fb);
    testModulesForm = parentForm.get('test_modules') as FormGroup;

    fixture = TestBed.createComponent(TestModulesSettingsComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('testModulesForm', testModulesForm);
    fixture.componentRef.setInput('logLevelOptions', LOG_LEVELS);
    fixture.detectChanges();
    compiled = fixture.nativeElement as HTMLElement;
  });

  function getRow(name: string): HTMLTableRowElement {
    const row = Array.from(
      compiled.querySelectorAll<HTMLTableRowElement>('tr.module-row')
    ).find(r => r.querySelector('.module-name')?.textContent?.trim() === name);
    if (!row) {
      throw new Error(`Missing row for module "${name}"`);
    }
    return row;
  }

  function getResetAllButton(): HTMLButtonElement {
    return compiled.querySelector(
      'button.reset-all-button'
    ) as HTMLButtonElement;
  }

  function getResetInfoButton(): HTMLButtonElement {
    return compiled.querySelector(
      'button.reset-info-button'
    ) as HTMLButtonElement;
  }

  it('should render heading, New badge, description, Reset to defaults button, status column, and all six modules in order', async () => {
    await fixture.whenStable();
    fixture.detectChanges();

    expect(
      compiled.querySelector('#test-modules-heading')?.textContent?.trim()
    ).toBe('Test Modules Configuration');
    expect(compiled.querySelector('.new-badge')?.textContent?.trim()).toBe(
      'New'
    );
    expect(compiled.querySelector('.inline-code')?.textContent?.trim()).toBe(
      'system.json'
    );
    expect(getResetAllButton().textContent?.trim()).toContain(
      'Reset to defaults'
    );
    expect(
      compiled.querySelector('th.status-header')?.textContent?.trim()
    ).toBe('Status');

    const names = Array.from(compiled.querySelectorAll('.module-name')).map(
      el => el.textContent?.trim()
    );
    expect(names).toEqual([
      'connection',
      'dns',
      'ntp',
      'protocol',
      'services',
      'tls',
    ]);
    expect(component.logLevelKeys()).toEqual([
      'DEBUG',
      'INFO',
      'WARNING',
      'ERROR',
      'CRITICAL',
    ]);

    const trigger = getRow('connection').querySelector('.log-level-value');
    expect(
      trigger?.querySelector('.log-level-label')?.textContent?.trim()
    ).toBe('INFO');
    expect(
      trigger?.querySelector('.log-level-supporting')?.textContent?.trim()
    ).toBe('Normal events and issues');
    expect(compiled.querySelector('input.timeout-input')).toBeNull();
    const timeoutSelect = getRow('connection').querySelector(
      'mat-select[formControlName="timeout"]'
    );
    expect(timeoutSelect?.textContent?.trim()).toBe('1800');
  });

  it('should disable all reset buttons when all values match defaults while keeping reset info reachable', () => {
    expect(getResetAllButton().disabled).toBeTrue();
    expect(getResetInfoButton().disabled).toBeFalse();
    const fieldButtons = Array.from(
      compiled.querySelectorAll<HTMLButtonElement>('button.reset-field-button')
    );
    expect(fieldButtons.length).toBe(12);
    expect(fieldButtons.every(btn => btn.disabled)).toBeTrue();
    expect(compiled.querySelector('.edited-indicator')).toBeNull();
  });

  it('should attach accessible names and tooltips to column help and reset info buttons', () => {
    const tooltips = fixture.debugElement
      .queryAll(By.css('button.help-button'))
      .map(de => ({
        label: (de.nativeElement as HTMLButtonElement).getAttribute(
          'aria-label'
        ),
        message: de.injector.get(MatTooltip).message,
        position: de.injector.get(MatTooltip).position,
      }));

    expect(tooltips).toEqual([
      {
        label: 'About test module log level',
        message: 'How much detail each module writes to its log',
        position: 'above',
      },
      {
        label: 'About test module timeout',
        message: 'Maximum time in seconds a module may run',
        position: 'above',
      },
    ]);

    const infoDe = fixture.debugElement.query(
      By.css('button.reset-info-button')
    );
    expect(
      (infoDe.nativeElement as HTMLButtonElement).getAttribute('aria-label')
    ).toBe('About Reset to defaults');
    const infoTooltip = infoDe.injector.get(MatTooltip);
    expect(infoTooltip.message).toBe(
      "Resets all module log levels back to the application default log level. Resets each module's timeout back to its built-in default value (set per module)."
    );
    expect(infoTooltip.position).toBe('below');
  });

  it('should show Edited in the status column without a pencil icon and enable matching reset controls', () => {
    testModulesForm.get(['connection', 'log_level'])?.setValue('DEBUG');
    testModulesForm.get(['dns', 'timeout'])?.setValue(120);
    fixture.detectChanges();

    const connectionRow = getRow('connection');
    expect(connectionRow.classList.contains('edited')).toBeTrue();
    const indicator = connectionRow.querySelector(
      'td.status-cell .edited-indicator'
    );
    expect(indicator?.textContent?.trim()).toBe('Edited');
    expect(indicator?.querySelector('mat-icon')).toBeNull();
    expect(connectionRow.querySelector('mat-hint')).toBeNull();

    const connectionResets = connectionRow.querySelectorAll<HTMLButtonElement>(
      'button.reset-field-button'
    );
    expect(connectionResets[0].disabled).toBeFalse();
    expect(connectionResets[1].disabled).toBeTrue();

    const dnsRow = getRow('dns');
    expect(dnsRow.classList.contains('edited')).toBeTrue();
    expect(dnsRow.querySelector('mat-hint')).toBeNull();
    const dnsResets = dnsRow.querySelectorAll<HTMLButtonElement>(
      'button.reset-field-button'
    );
    expect(dnsResets[0].disabled).toBeTrue();
    expect(dnsResets[1].disabled).toBeFalse();

    expect(getRow('ntp').classList.contains('edited')).toBeFalse();
    expect(getResetAllButton().disabled).toBeFalse();
  });

  it('should not show Edited for saved overrides until the user makes a change', () => {
    fixture.componentRef.setInput('savedTestModules', {
      connection: { log_level: 'DEBUG' },
    });
    testModulesForm.get(['connection', 'log_level'])?.setValue('DEBUG');
    fixture.detectChanges();

    const connectionRow = getRow('connection');
    const resetLogBtn = connectionRow.querySelector(
      'button[aria-label="Reset connection log level to INFO"]'
    ) as HTMLButtonElement;

    expect(connectionRow.classList.contains('edited')).toBeFalse();
    expect(connectionRow.querySelector('.edited-indicator')).toBeNull();
    expect(resetLogBtn.disabled).toBeFalse();
    expect(getResetAllButton().disabled).toBeFalse();

    testModulesForm.get(['connection', 'log_level'])?.setValue('ERROR');
    fixture.detectChanges();
    expect(connectionRow.classList.contains('edited')).toBeTrue();
    expect(connectionRow.querySelector('.edited-indicator')).not.toBeNull();

    testModulesForm.get(['connection', 'log_level'])?.setValue('DEBUG');
    fixture.detectChanges();
    expect(connectionRow.classList.contains('edited')).toBeFalse();

    testModulesForm.get(['connection', 'log_level'])?.setValue('INFO');
    fixture.detectChanges();
    expect(connectionRow.classList.contains('edited')).toBeTrue();
    expect(connectionRow.querySelector('.edited-indicator')).not.toBeNull();

    testModulesForm.get(['connection', 'log_level'])?.setValue('DEBUG');
    fixture.detectChanges();
    expect(connectionRow.classList.contains('edited')).toBeFalse();

    resetLogBtn.click();
    fixture.detectChanges();
    expect(testModulesForm.get(['connection', 'log_level'])?.value).toBe(
      'INFO'
    );
    expect(connectionRow.classList.contains('edited')).toBeTrue();
    expect(parentForm.dirty).toBeTrue();

    fixture.componentRef.setInput('savedTestModules', {});
    fixture.detectChanges();
    expect(connectionRow.classList.contains('edited')).toBeFalse();
  });

  it('should reset a single log level to its default, mark parent form dirty, and restore focus to the select', () => {
    testModulesForm.get(['connection', 'log_level'])?.setValue('DEBUG');
    fixture.detectChanges();
    expect(parentForm.pristine).toBeTrue();

    const connectionRow = getRow('connection');
    const resetLogBtn = connectionRow.querySelector(
      'button[aria-label="Reset connection log level to INFO"]'
    ) as HTMLButtonElement;
    resetLogBtn.focus();
    resetLogBtn.click();
    fixture.detectChanges();

    expect(testModulesForm.get(['connection', 'log_level'])?.value).toBe(
      'INFO'
    );
    expect(parentForm.dirty).toBeTrue();
    expect(resetLogBtn.disabled).toBeTrue();
    expect(connectionRow.classList.contains('edited')).toBeFalse();
    expect(document.activeElement).toBe(
      connectionRow.querySelector('mat-select[formControlName="log_level"]')
    );
  });

  it('should reset a single timeout to its default and restore focus to the select', () => {
    testModulesForm.get(['ntp', 'timeout'])?.setValue(180);
    fixture.detectChanges();

    const ntpRow = getRow('ntp');
    const resetTimeoutBtn = ntpRow.querySelector(
      'button[aria-label="Reset ntp timeout to 90 sec"]'
    ) as HTMLButtonElement;
    resetTimeoutBtn.focus();
    resetTimeoutBtn.click();
    fixture.detectChanges();

    expect(testModulesForm.get(['ntp', 'timeout'])?.value).toBe(90);
    expect(parentForm.dirty).toBeTrue();
    expect(resetTimeoutBtn.disabled).toBeTrue();
    expect(document.activeElement).toBe(
      ntpRow.querySelector('mat-select[formControlName="timeout"]')
    );
  });

  it('should reset all modified fields to defaults and move focus to the heading', () => {
    testModulesForm.get(['connection', 'log_level'])?.setValue('ERROR');
    testModulesForm.get(['tls', 'timeout'])?.setValue(900);
    fixture.detectChanges();

    const resetAllBtn = getResetAllButton();
    resetAllBtn.focus();
    resetAllBtn.click();
    fixture.detectChanges();

    expect(testModulesForm.get(['connection', 'log_level'])?.value).toBe(
      'INFO'
    );
    expect(testModulesForm.get(['tls', 'timeout'])?.value).toBe(540);
    expect(parentForm.dirty).toBeTrue();
    expect(resetAllBtn.disabled).toBeTrue();
    expect(compiled.querySelector('tr.module-row.edited')).toBeNull();
    expect(compiled.querySelector('.edited-indicator')).toBeNull();
    const fieldButtons = Array.from(
      compiled.querySelectorAll<HTMLButtonElement>('button.reset-field-button')
    );
    expect(fieldButtons.every(btn => btn.disabled)).toBeTrue();
    expect(document.activeElement).toBe(
      compiled.querySelector('#test-modules-heading')
    );
  });

  it('should open timeout mat-select options with sec labels and tags and update value on selection', () => {
    const ntpSelect = getRow('ntp').querySelector(
      'mat-select[formControlName="timeout"]'
    ) as HTMLElement;
    ntpSelect.click();
    fixture.detectChanges();

    const options = Array.from(
      document.querySelectorAll<HTMLElement>('.timeout-select-panel mat-option')
    );
    const rows = options.map(el => ({
      label: el.querySelector('.timeout-option-label')?.textContent?.trim(),
      tag: el.querySelector('.timeout-option-tag')?.textContent?.trim() ?? null,
    }));
    expect(rows).toContain({ label: '20 sec', tag: 'Min' });
    expect(rows).toContain({ label: '90 sec', tag: 'Default' });
    expect(rows).toContain({ label: '100 sec', tag: null });
    expect(rows).toContain({ label: '180 sec', tag: 'Max' });

    options.find(el => el.textContent?.includes('100 sec'))?.click();
    fixture.detectChanges();

    expect(testModulesForm.get(['ntp', 'timeout'])?.value).toBe(100);
    expect(ntpSelect.textContent?.trim()).toBe('100');
    expect(parentForm.dirty).toBeTrue();
  });

  it('should disable reset buttons and timeout select while the form is disabled, keeping reset info enabled', () => {
    testModulesForm.get(['connection', 'log_level'])?.setValue('DEBUG');
    testModulesForm.disable();
    fixture.detectChanges();

    expect(getResetAllButton().disabled).toBeTrue();
    expect(getResetInfoButton().disabled).toBeFalse();
    const fieldButtons = Array.from(
      compiled.querySelectorAll<HTMLButtonElement>('button.reset-field-button')
    );
    expect(fieldButtons.every(btn => btn.disabled)).toBeTrue();
    expect(
      getRow('connection')
        .querySelector('mat-select[formControlName="timeout"]')
        ?.getAttribute('aria-disabled')
    ).toBe('true');
  });

  it('should generate 10s/100s timeout presets including min, default, max and their tags', () => {
    const expectedByModule: Record<string, number[]> = {
      connection: [
        500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700,
        1800, 1900, 2000, 2100, 2200, 2300, 2400,
      ],
      dns: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 180],
      ntp: [20, 30, 40, 50, 60, 70, 80, 90, 100, 180],
      protocol: [30, 40, 50, 60, 70, 80, 90, 100, 200, 300, 400, 500, 600],
      services: [
        200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400,
        1500, 1600, 1700, 1800,
      ],
      tls: [100, 200, 300, 400, 500, 540, 600, 700, 800, 900],
    };

    for (const mod of TEST_MODULE_DEFAULTS) {
      expect(Array.from(component.getTimeoutOptions(mod)))
        .withContext(mod.name)
        .toEqual(expectedByModule[mod.name]);
      expect(component.getTimeoutOptionTag(mod, mod.minTimeout)).toBe('Min');
      expect(component.getTimeoutOptionTag(mod, mod.timeout)).toBe('Default');
      expect(component.getTimeoutOptionTag(mod, mod.maxTimeout)).toBe('Max');
    }

    expect(
      component.getTimeoutOptionTag(TEST_MODULE_DEFAULTS[0], 600)
    ).toBeNull();
  });

  it('should include custom saved timeout values in sorted order alongside preset options', () => {
    const connection = TEST_MODULE_DEFAULTS[0];
    fixture.componentRef.setInput('savedTestModules', {
      connection: { timeout: 750 },
    });
    testModulesForm.get(['connection', 'timeout'])?.setValue(750);
    fixture.detectChanges();

    const options = component.getTimeoutOptions(connection);
    expect(options).toContain(750);
    expect(options.indexOf(750)).toBe(options.indexOf(700) + 1);

    // Selecting a preset keeps the saved custom value selectable until save.
    testModulesForm.get(['connection', 'timeout'])?.setValue(600);
    expect(component.getTimeoutOptions(connection)).toContain(750);
  });
});
