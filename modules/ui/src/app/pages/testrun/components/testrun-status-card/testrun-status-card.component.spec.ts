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

import { TestrunStatusCardComponent } from './testrun-status-card.component';
import {
  ResultOfTestrun,
  StatusOfTestResult,
  StatusOfTestrun,
  TestrunStatus,
  TestsData,
} from '../../../../model/testrun-status';
import {
  MOCK_PROGRESS_DATA_CANCELLED,
  MOCK_PROGRESS_DATA_CANCELLING,
  MOCK_PROGRESS_DATA_COMPLIANT,
  MOCK_PROGRESS_DATA_IN_PROGRESS,
  MOCK_PROGRESS_DATA_MONITORING,
  MOCK_PROGRESS_DATA_PROCEED,
  MOCK_PROGRESS_DATA_STARTING,
  MOCK_PROGRESS_DATA_VALIDATING,
  MOCK_PROGRESS_DATA_WAITING_FOR_DEVICE,
  MOCK_PROGRESS_DATA_WITH_ERROR,
  TEST_DATA,
  TEST_DATA_RESULT,
} from '../../../../mocks/testrun.mock';
import { MonitoringTimerService } from '../../../../services/monitoring-timer.service';

describe('ProgressStatusCardComponent', () => {
  let component: TestrunStatusCardComponent;
  let fixture: ComponentFixture<TestrunStatusCardComponent>;

  /** The tests payload Testrun sends until the tests are loaded. */
  const testsNotLoaded: TestsData = { total: 0, results: [] };

  /** The tests payload Testrun sends once loaded, before any test has run. */
  const testsJustLoaded: TestsData = {
    total: TEST_DATA_RESULT.length,
    results: TEST_DATA_RESULT.map(test => ({
      ...test,
      result: StatusOfTestResult.NotStarted,
    })),
  };

  describe('Class tests', () => {
    beforeEach(() => {
      TestBed.configureTestingModule({
        imports: [TestrunStatusCardComponent],
      });
      fixture = TestBed.createComponent(TestrunStatusCardComponent);
      component = fixture.componentInstance;
    });

    it('should create', () => {
      expect(component).toBeTruthy();
    });

    describe('#getClass', () => {
      const availableClasses = {
        progress: false,
        'completed-success': false,
        'completed-failed': false,
        canceled: false,
        error: false,
      };

      const statusesForProgressClass = [
        StatusOfTestrun.InProgress,
        StatusOfTestrun.WaitingForDevice,
        StatusOfTestrun.Monitoring,
        StatusOfTestrun.Cancelling,
        StatusOfTestrun.Stopping,
      ];

      const statusesForCompletedSuccessClass = [
        StatusOfTestrun.Complete,
        StatusOfTestrun.CompliantLimited,
        StatusOfTestrun.CompliantHigh,
        StatusOfTestrun.Proceed,
      ];

      const statusesForCompletedFailedClass = [
        StatusOfTestrun.Complete,
        StatusOfTestrun.DoNotProceed,
      ];

      statusesForProgressClass.forEach(testCase => {
        it(`should have class "progress" if status "${testCase}"`, () => {
          const expectedResult = { ...availableClasses, progress: true };

          const result = component.getClass(testCase);

          expect(result).toEqual(expectedResult);
        });
      });

      statusesForCompletedSuccessClass.forEach(testCase => {
        it(`should have class "completed-success" if status "${testCase}"`, () => {
          const expectedResult = {
            ...availableClasses,
            'completed-success': true,
          };

          const result = component.getClass(
            testCase,
            ResultOfTestrun.Compliant
          );

          expect(result).toEqual(expectedResult);
        });
      });

      statusesForCompletedFailedClass.forEach(testCase => {
        it(`should have class "completed-failed" if status "${testCase}"`, () => {
          const expectedResult = {
            ...availableClasses,
            'completed-failed': true,
          };

          const result = component.getClass(
            testCase,
            ResultOfTestrun.NonCompliant
          );

          expect(result).toEqual(expectedResult);
        });
      });

      it('should have class "canceled" if status "Cancelled"', () => {
        const expectedResult = {
          ...availableClasses,
          canceled: true,
        };

        const result = component.getClass(StatusOfTestrun.Cancelled);

        expect(result).toEqual(expectedResult);
      });

      it('should have class "error" if status "Error"', () => {
        const expectedResult = {
          ...availableClasses,
          error: true,
        };

        const result = component.getClass(StatusOfTestrun.Error);

        expect(result).toEqual(expectedResult);
      });
    });

    describe('#getTestsResult', () => {
      it('should return correct test result if status "In Progress"', () => {
        const expectedResult = '2/26';

        const result = component.getTestsResult(MOCK_PROGRESS_DATA_IN_PROGRESS);

        expect(result).toEqual(expectedResult);
      });

      it('should return correct test result if status "Compliant"', () => {
        const expectedResult = '2/26';

        const result = component.getTestsResult(MOCK_PROGRESS_DATA_COMPLIANT);

        expect(result).toEqual(expectedResult);
      });

      it('should return correct test result if status "Cancelled"', () => {
        const expectedResult = '2/26';

        const result = component.getTestsResult(MOCK_PROGRESS_DATA_CANCELLED);

        expect(result).toEqual(expectedResult);
      });

      it('should not include Error and Not Started status in completed test result', () => {
        const expectedResult = '1/3';

        const result = component.getTestsResult(MOCK_PROGRESS_DATA_WITH_ERROR);

        expect(result).toEqual(expectedResult);
      });

      it('should return empty string if no data', () => {
        const expectedResult = '-/-';

        const result = component.getTestsResult({} as TestrunStatus);

        expect(result).toEqual(expectedResult);
      });
    });

    describe('#hasTestsResult', () => {
      // These mocks carry tests data, so only the status hides the counts.
      const preExecutionStatuses = [
        MOCK_PROGRESS_DATA_STARTING,
        MOCK_PROGRESS_DATA_VALIDATING,
        MOCK_PROGRESS_DATA_WAITING_FOR_DEVICE,
        MOCK_PROGRESS_DATA_MONITORING,
      ];

      const statusesWithLoadedTests = [
        MOCK_PROGRESS_DATA_IN_PROGRESS,
        MOCK_PROGRESS_DATA_CANCELLING,
        MOCK_PROGRESS_DATA_CANCELLED,
        MOCK_PROGRESS_DATA_COMPLIANT,
      ];

      preExecutionStatuses.forEach(testCase => {
        it(`should return false if status "${testCase.status}"`, () => {
          const result = component.hasTestsResult(testCase);

          expect(result).toBeFalse();
        });
      });

      statusesWithLoadedTests.forEach(testCase => {
        it(`should return true if status "${testCase.status}" and tests are loaded`, () => {
          const result = component.hasTestsResult(testCase);

          expect(result).toBeTrue();
        });
      });

      it('should return false if status "In Progress" and tests are not loaded yet', () => {
        const result = component.hasTestsResult({
          ...MOCK_PROGRESS_DATA_IN_PROGRESS,
          tests: testsNotLoaded,
        });

        expect(result).toBeFalse();
      });

      it('should return false if status "Cancelled" before tests are loaded', () => {
        const result = component.hasTestsResult({
          ...MOCK_PROGRESS_DATA_CANCELLED,
          tests: testsNotLoaded,
        });

        expect(result).toBeFalse();
      });

      it('should return false if no data', () => {
        const result = component.hasTestsResult({} as TestrunStatus);

        expect(result).toBeFalse();
      });
    });

    describe('#getTestStatusText should return status text as', () => {
      it('"Status" if not finished', () => {
        const expectedText = 'Status';

        const result = component.getTestStatusText(
          MOCK_PROGRESS_DATA_MONITORING
        );

        expect(result).toEqual(expectedText);
      });

      it('"Result" if finished and not Pilot statuses', () => {
        const expectedText = 'Result';

        const result = component.getTestStatusText(
          MOCK_PROGRESS_DATA_COMPLIANT
        );

        expect(result).toEqual(expectedText);
      });
    });

    describe('#getTestStatus', () => {
      it('should return test result if testrun has status "Complete"', () => {
        const expectedResult = MOCK_PROGRESS_DATA_COMPLIANT.result as string;

        const result = component.getTestStatus(MOCK_PROGRESS_DATA_COMPLIANT);

        expect(result).toEqual(expectedResult);
      });

      it('should return test status "Cancelled" if status "Cancelled"', () => {
        const result = component.getTestStatus(MOCK_PROGRESS_DATA_CANCELLED);

        expect(result).toEqual(StatusOfTestrun.Cancelled);
      });

      it('should return test status "In Progress" if status "In Progress"', () => {
        const result = component.getTestStatus(MOCK_PROGRESS_DATA_IN_PROGRESS);

        expect(result).toEqual(StatusOfTestrun.InProgress);
      });

      it('should return test status "Monitoring" if finished with status "Monitoring"', () => {
        const MOCK_MONITORING_FINISHED_DATA = {
          ...MOCK_PROGRESS_DATA_MONITORING,
          finished: '2023-06-22T09:20:00.123Z',
        };

        const result = component.getTestStatus(MOCK_MONITORING_FINISHED_DATA);

        expect(result).toEqual(StatusOfTestrun.Monitoring);
      });
    });

    describe('#getProgressValue', () => {
      it('should return correct progress value if status "In Progress"', () => {
        const expectedResult = Math.round((2 / 26) * 100);

        const result = component.getProgressValue(
          MOCK_PROGRESS_DATA_IN_PROGRESS
        );

        expect(result).toEqual(expectedResult);
      });

      it('should return zero if no data', () => {
        const expectedResult = 0;

        const result = component.getProgressValue({} as TestrunStatus);

        expect(result).toEqual(expectedResult);
      });
    });
  });

  describe('DOM tests', () => {
    let compiled: HTMLElement;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [TestrunStatusCardComponent],
      }).compileComponents();

      fixture = TestBed.createComponent(TestrunStatusCardComponent);
      compiled = fixture.nativeElement as HTMLElement;
      component = fixture.componentInstance;
    });

    /**
     * Expects the Status card to span the progress card, lined up with the
     * status area (spinner, timer) below it, within the host at `width`.
     */
    function expectStatusCardToSpanProgressCard(width: string): void {
      compiled.style.width = width;
      fixture.detectChanges();

      const hostRect = compiled.getBoundingClientRect();
      const cardRect = (
        compiled.querySelector('.progress-card') as HTMLElement
      ).getBoundingClientRect();
      const statusCardRect = (
        compiled.querySelector('.progress-card-info-status') as HTMLElement
      ).getBoundingClientRect();
      const statusAreaRect = (
        compiled.querySelector('.progress-card-status') as HTMLElement
      ).getBoundingClientRect();

      expect(cardRect.left).toBeGreaterThanOrEqual(hostRect.left);
      expect(cardRect.right).toBeLessThanOrEqual(hostRect.right);
      expect(statusCardRect.left).toBeCloseTo(cardRect.left, 0);
      expect(statusCardRect.right).toBeCloseTo(cardRect.right, 0);
      expect(statusAreaRect.left).toBeCloseTo(cardRect.left, 0);
      expect(statusAreaRect.right).toBeCloseTo(cardRect.right, 0);
      expect(statusCardRect.bottom).toBeLessThanOrEqual(statusAreaRect.top);
    }

    describe('with not systemStatus$ data', () => {
      beforeEach(() => {
        (component.systemStatus as unknown) = null;
        fixture.detectChanges();
      });

      it('should not have content', () => {
        const progressCardEl = compiled.querySelector('.progress-card');

        expect(progressCardEl).toBeNull();
      });
    });

    describe('with available systemStatus$ data, as Cancelled', () => {
      beforeEach(() => {
        component.systemStatus = MOCK_PROGRESS_DATA_CANCELLED;
        fixture.detectChanges();
      });

      it('should have progress card content', () => {
        const progressCardEl = compiled.querySelector('.progress-card');

        expect(progressCardEl).not.toBeNull();
      });

      it('should have class "canceled" on progress card element', () => {
        const progressCardEl = compiled.querySelector('.progress-card');

        expect(progressCardEl?.classList).toContain('canceled');
      });

      it('should have progress bar element', () => {
        const progressBarEl = compiled.querySelector('.progress-bar');

        expect(progressBarEl).not.toBeNull();
      });

      it('should have progress card status text as "Cancelled"', () => {
        const progressCardStatusText = compiled.querySelector(
          '.progress-card-info-status .progress-card-info-text > span'
        );

        expect(progressCardStatusText).not.toBeNull();
        expect(progressCardStatusText?.textContent).toEqual('Cancelled');
      });

      it('should have "Tests executed" card with the executed tests count', () => {
        const testsCardText = compiled.querySelector(
          '.progress-card-info-tests .progress-card-info-text > span'
        );

        expect(testsCardText?.textContent).toEqual('2/26');
      });
    });

    describe('with available systemStatus$ data, as Cancelled before any test ran', () => {
      beforeEach(() => {
        component.systemStatus = {
          ...MOCK_PROGRESS_DATA_CANCELLED,
          tests: testsNotLoaded,
        };
        fixture.detectChanges();
      });

      it('should not have "Tests executed" card', () => {
        const testsCardEl = compiled.querySelector('.progress-card-info-tests');

        expect(testsCardEl).toBeNull();
      });
    });

    describe('with available systemStatus$ data, as "In Progress"', () => {
      beforeEach(() => {
        component.systemStatus = MOCK_PROGRESS_DATA_IN_PROGRESS;
        fixture.detectChanges();
      });

      it('should have class "progress" on progress card element', () => {
        const progressCardEl = compiled.querySelector('.progress-card');

        expect(progressCardEl?.classList).toContain('progress');
      });

      it('should have progress bar element', () => {
        const progressBarEl = compiled.querySelector('.progress-bar');

        expect(progressBarEl).not.toBeNull();
      });

      it('should not have progress card result', () => {
        const progressCardResultEl = compiled.querySelector(
          '.progress-card-result-text span'
        );

        expect(progressCardResultEl).toBeNull();
      });

      it('should have progress card status text as "In Progress"', () => {
        const progressCardStatusText = compiled.querySelector(
          '.progress-card-info-status .progress-card-info-text > span'
        );

        expect(progressCardStatusText).not.toBeNull();
        expect(progressCardStatusText?.textContent).toEqual('In Progress');
      });

      it('should have "Tests executed" card with the executed tests count', () => {
        const testsCardTitle = compiled.querySelector(
          '.progress-card-info-tests .progress-card-info-title'
        );
        const testsCardText = compiled.querySelector(
          '.progress-card-info-tests .progress-card-info-text > span'
        );

        expect(testsCardTitle?.textContent).toEqual('Tests executed');
        expect(testsCardText?.textContent).toEqual('2/26');
      });
    });

    describe('with available systemStatus$ data, as "In Progress" before tests are loaded', () => {
      beforeEach(() => {
        component.systemStatus = {
          ...MOCK_PROGRESS_DATA_IN_PROGRESS,
          tests: testsNotLoaded,
        };
        fixture.detectChanges();
      });

      it('should not have "Tests executed" card', () => {
        const testsCardEl = compiled.querySelector('.progress-card-info-tests');

        expect(testsCardEl).toBeNull();
      });

      it('should have progress bar element', () => {
        const progressBarEl = compiled.querySelector('.progress-bar');

        expect(progressBarEl).not.toBeNull();
      });
    });

    describe('with available systemStatus$ data, as "In Progress" once tests are loaded', () => {
      beforeEach(() => {
        component.systemStatus = {
          ...MOCK_PROGRESS_DATA_IN_PROGRESS,
          tests: testsJustLoaded,
        };
        fixture.detectChanges();
      });

      it('should have "Tests executed" card with no tests executed yet', () => {
        const testsCardText = compiled.querySelector(
          '.progress-card-info-tests .progress-card-info-text > span'
        );

        expect(testsCardText?.textContent).toEqual('0/3');
      });
    });

    describe('with available systemStatus$ data, as Compliant', () => {
      beforeEach(() => {
        component.systemStatus = MOCK_PROGRESS_DATA_COMPLIANT;
        fixture.detectChanges();
      });

      it('should have "Tests executed" card with the executed tests count', () => {
        const testsCardText = compiled.querySelector(
          '.progress-card-info-tests .progress-card-info-text > span'
        );

        expect(testsCardText?.textContent).toEqual('2/26');
      });
    });

    describe('with available systemStatus$ data, as "In Progress" and finish date', () => {
      beforeEach(() => {
        component.systemStatus = {
          ...MOCK_PROGRESS_DATA_IN_PROGRESS,
          finished: '2023-06-22T09:26:00.123Z',
        };
        fixture.detectChanges();
      });

      it('should not have progress card result', () => {
        const progressCardResultEl = compiled.querySelector(
          '.progress-card-result-text span'
        );

        expect(progressCardResultEl).toBeNull();
      });
    });

    describe('with available systemStatus$ data, as Waiting for Device', () => {
      beforeEach(() => {
        component.systemStatus = MOCK_PROGRESS_DATA_WAITING_FOR_DEVICE;
        fixture.detectChanges();
      });

      it('should have progress card content', () => {
        const progressCardEl = compiled.querySelector('.progress-card');

        expect(progressCardEl).not.toBeNull();
      });

      it('should have class "progress" on progress card element', () => {
        const progressCardEl = compiled.querySelector('.progress-card');

        expect(progressCardEl?.classList).toContain('progress');
      });

      it('should have progress card result title', () => {
        const progressCardResultEl = compiled.querySelector(
          '.progress-card-result-title'
        );

        expect(progressCardResultEl).not.toBeNull();
        expect(progressCardResultEl?.textContent?.trim()).toEqual(
          'Please connect and power on your device'
        );
      });

      it('should have progress card status text as "Waiting for Device"', () => {
        const progressCardStatusText = compiled.querySelector(
          '.progress-card-info-status .progress-card-info-text > span'
        );

        expect(progressCardStatusText).not.toBeNull();
        expect(progressCardStatusText?.textContent).toEqual(
          'Waiting for Device'
        );
      });

      it('should not have "Tests executed" card', () => {
        const testsCardEl = compiled.querySelector('.progress-card-info-tests');

        expect(testsCardEl).toBeNull();
      });

      ['1280px', '435px'].forEach(width => {
        it(`should align the status card with the spinner below it at ${width} width`, () => {
          expectStatusCardToSpanProgressCard(width);
        });
      });
    });

    describe('with available systemStatus$ data, as Starting or Validating Network', () => {
      [MOCK_PROGRESS_DATA_STARTING, MOCK_PROGRESS_DATA_VALIDATING].forEach(
        systemStatus => {
          it(`should not have "Tests executed" card if status "${systemStatus.status}"`, () => {
            component.systemStatus = systemStatus;
            fixture.detectChanges();

            const testsCardEl = compiled.querySelector(
              '.progress-card-info-tests'
            );

            expect(testsCardEl).toBeNull();
          });
        }
      );
    });

    describe('with available systemStatus$ data, as Monitoring', () => {
      beforeEach(() => {
        TestBed.inject(MonitoringTimerService).clearSession();
        component.systemStatus = MOCK_PROGRESS_DATA_MONITORING;
        component.monitorPeriod = 300;
        fixture.detectChanges();
      });

      afterEach(() => {
        TestBed.inject(MonitoringTimerService).clearSession();
      });

      it('should have progress card content', () => {
        const progressCardEl = compiled.querySelector('.progress-card');

        expect(progressCardEl).not.toBeNull();
      });

      it('should have class "progress" on progress card element', () => {
        const progressCardEl = compiled.querySelector('.progress-card');

        expect(progressCardEl?.classList).toContain('progress');
      });

      it('should not have progress card result title during Monitoring', () => {
        const progressCardResultEl = compiled.querySelector(
          '.progress-card-result-title'
        );

        expect(progressCardResultEl).toBeNull();
      });

      it('should have progress card status text as "Monitoring"', () => {
        const progressCardStatusText = compiled.querySelector(
          '.progress-card-info-status .progress-card-info-text > span'
        );

        expect(progressCardStatusText).not.toBeNull();
        expect(progressCardStatusText?.textContent).toEqual('Monitoring');
      });

      it('should not have "Tests executed" card', () => {
        const testsCardEl = compiled.querySelector('.progress-card-info-tests');

        expect(testsCardEl).toBeNull();
      });

      ['1280px', '435px'].forEach(width => {
        it(`should align the status card with the timer below it at ${width} width`, () => {
          expectStatusCardToSpanProgressCard(width);
        });
      });

      it('should render the countdown timer component during Monitoring', () => {
        const timerEl = compiled.querySelector('app-timer');

        expect(timerEl).not.toBeNull();
      });

      it('should keep the per-second countdown silent inside the polite status card', () => {
        const card = compiled.querySelector('.progress-card') as HTMLElement;
        const timer = card.querySelector('[role="timer"]') as HTMLElement;
        const remainingTime = Array.from(timer.querySelectorAll('span')).find(
          span => span.textContent?.includes('Remaining monitoring time')
        );

        expect(card.getAttribute('role')).toBe('status');
        expect(card.getAttribute('aria-live')).toBe('polite');
        expect(timer.getAttribute('aria-live')).toBe('off');
        expect(timer.hasAttribute('aria-label')).toBeFalse();
        expect(remainingTime?.textContent?.trim()).toBe(
          'Remaining monitoring time: 5 minutes 0 seconds'
        );
        expect(remainingTime?.closest('[aria-live]')).toBe(timer);
      });

      it('should not render timer component when monitorPeriod is not defined', () => {
        fixture.componentRef.setInput('monitorPeriod', undefined);
        fixture.detectChanges();

        const timerEl = compiled.querySelector('app-timer');
        expect(timerEl).toBeNull();
      });
    });

    describe('with available systemStatus$ data, as "Proceed"', () => {
      beforeEach(() => {
        // The tests payload Testrun sends, so the "Tests executed" card shows.
        component.systemStatus = {
          ...MOCK_PROGRESS_DATA_PROCEED,
          tests: TEST_DATA,
        };
        fixture.detectChanges();
      });

      it('should have "Tests executed" card with the executed tests count', () => {
        const testsCardText = compiled.querySelector(
          '.progress-card-info-tests .progress-card-info-text > span'
        );

        expect(testsCardText?.textContent).toEqual('2/26');
      });

      it('should have status', () => {
        const titleEl = compiled.querySelectorAll(
          '.progress-card-info-status .progress-card-info-title'
        )[0];
        const textEl = compiled.querySelectorAll(
          '.progress-card-info-status .progress-card-info-text'
        )[0];

        expect(titleEl.textContent).toEqual('Result');
        expect(textEl.textContent).toEqual('Compliant');
      });

      it('should have Pilot recommendations', () => {
        const titleEl = compiled.querySelectorAll(
          '.progress-card-info-status .progress-card-info-title'
        )[1];
        const textEl = compiled.querySelectorAll(
          '.progress-card-info-status .progress-card-info-text'
        )[1];

        expect(titleEl.textContent?.trim()).toEqual(
          'Preliminary Pilot Recommendation'
        );
        expect(textEl.textContent?.trim()).toEqual('Proceed');
      });

      it('should reflow and fit within a narrow container at 200% zoom without horizontal overflow', () => {
        compiled.style.width = '435px';
        fixture.detectChanges();

        const progressCardEl = compiled.querySelector(
          '.progress-card'
        ) as HTMLElement;
        const cardStyle = window.getComputedStyle(progressCardEl);
        const hostRect = compiled.getBoundingClientRect();
        const cardRect = progressCardEl.getBoundingClientRect();

        expect(cardStyle.flexWrap).toBe('wrap');
        expect(cardStyle.boxSizing).toBe('border-box');
        expect(cardRect.width).toBeLessThanOrEqual(hostRect.width);
        expect(cardRect.left).toBeGreaterThanOrEqual(hostRect.left);
        expect(cardRect.right).toBeLessThanOrEqual(hostRect.right);
      });
    });
  });
});
