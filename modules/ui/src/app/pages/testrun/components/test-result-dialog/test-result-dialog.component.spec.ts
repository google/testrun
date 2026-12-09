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
import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TestResultDialogComponent } from './test-result-dialog.component';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import {
  TEST_DATA_RESULT_WITH_EMPTY_ERROR_DETAILS,
  TEST_DATA_RESULT_WITH_ERROR_DETAILS,
  TEST_DATA_RESULT_WITH_RECOMMENDATIONS,
} from '../../../../mocks/testrun.mock';
import {
  IResult,
  RequiredResult,
  StatusOfTestResult,
} from '../../../../model/testrun-status';

describe('TestResultDialogComponent', () => {
  let component: TestResultDialogComponent;
  let fixture: ComponentFixture<TestResultDialogComponent>;
  let compiled: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestResultDialogComponent],
      providers: [
        {
          provide: MatDialogRef,
          useValue: {
            keydownEvents: () => of(new KeyboardEvent('keydown', { code: '' })),
            close: () => ({}),
          },
        },
        { provide: MAT_DIALOG_DATA, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TestResultDialogComponent);
    component = fixture.componentInstance;
    component.data = {
      testResult: TEST_DATA_RESULT_WITH_RECOMMENDATIONS[0],
    };
    compiled = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should close dialog on click "Close" button', () => {
    const closeSpy = spyOn(component.dialogRef, 'close');
    const closeButton = compiled.querySelector(
      '.close-button'
    ) as HTMLButtonElement;

    closeButton?.click();

    expect(closeSpy).toHaveBeenCalled();

    closeSpy.calls.reset();
  });

  it('should title the dialog with the test name as a native level 2 heading', () => {
    const headings = compiled.querySelectorAll(
      'h1, h2, h3, h4, h5, h6, [role="heading"]'
    );
    const title = headings[0];

    expect(headings.length).toBe(1);
    expect(title?.tagName).toBe('H2');
    expect(title?.textContent?.trim()).toBe('dns.network.from_dhcp');
    // Native semantics leave no ARIA heading role to keep in sync.
    expect(title?.hasAttribute('role')).toBeFalse();
    expect(title?.hasAttribute('aria-level')).toBeFalse();
  });

  it('should list the steps to resolve under their label', () => {
    const steps = Array.from(
      compiled.querySelectorAll('.info-steps-list li')
    ).map(step => step.textContent?.trim());

    expect(compiled.querySelector('.info-label.steps')?.textContent).toBe(
      'Steps to resolve'
    );
    expect(steps).toEqual([
      'An example of a step to resolve',
      'Disable any running NTP server',
    ]);
  });

  describe('for an error result with details only', () => {
    beforeEach(() => {
      component.data = {
        testResult: {
          name: 'ntp.network.ntp_support',
          description: 'An error occurred whilst running this test',
          result: StatusOfTestResult.Error,
          details: 'NTP server capture file not found',
          required_result: RequiredResult.Required,
        },
      };
      fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
      fixture.detectChanges();
    });

    it('should show the details without an empty "Steps to resolve" section', () => {
      expect(compiled.textContent).not.toContain('Steps to resolve');
      expect(compiled.querySelector('ul')).toBeNull();
      expect(compiled.querySelector('.info-details')?.textContent?.trim()).toBe(
        'NTP server capture file not found'
      );
    });
  });

  describe('details', () => {
    function showTestResult(testResult: IResult): void {
      component.data = { testResult };
      fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
      fixture.detectChanges();
    }

    const getDetailsSection = (): HTMLElement | null =>
      compiled.querySelector('.details-info');

    it('should show no "Details" section for an error result without details', () => {
      TEST_DATA_RESULT_WITH_EMPTY_ERROR_DETAILS.forEach(testResult => {
        showTestResult(testResult);

        expect(getDetailsSection()).withContext(testResult.name).toBeNull();
        expect(compiled.textContent)
          .withContext(testResult.name)
          .not.toContain('Details');
      });
    });

    it('should show the details of an error result under their label', () => {
      showTestResult(TEST_DATA_RESULT_WITH_ERROR_DETAILS[0]);

      expect(
        getDetailsSection()?.querySelector('.info-label')?.textContent
      ).toBe('Details');
      expect(compiled.querySelector('.info-details')?.textContent).toBe(
        'NTP server capture file not found'
      );
    });

    it('should show the details without surrounding whitespace', () => {
      showTestResult({
        ...TEST_DATA_RESULT_WITH_ERROR_DETAILS[0],
        details: '\n  NTP server capture file not found  ',
      });

      expect(compiled.querySelector('.info-details')?.textContent).toBe(
        'NTP server capture file not found'
      );
    });

    it('should show a list of details joined as in the report', () => {
      showTestResult(TEST_DATA_RESULT_WITH_ERROR_DETAILS[1]);

      expect(compiled.querySelector('.info-details')?.textContent).toBe(
        'Device interface could not be resolved; Switch did not respond to the interface status request'
      );
    });

    it('should show the steps to resolve without an empty "Details" section', () => {
      // The API sends an empty list for a result without details.
      showTestResult({
        ...TEST_DATA_RESULT_WITH_RECOMMENDATIONS[0],
        details: [],
      });

      expect(compiled.querySelectorAll('.info-steps-list li').length).toBe(2);
      expect(getDetailsSection()).toBeNull();
    });
  });
});
