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
import { Component, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatNativeDateModule } from '@angular/material/core';
import { MatCalendar, MatDatepickerModule } from '@angular/material/datepicker';

import { FilterCalendarHeaderComponent } from './filter-calendar-header.component';

/** Calendar with the header, as in the Reports filter dialog. */
@Component({
  selector: 'app-calendar-host',
  template: `<mat-calendar
    [headerComponent]="header"
    [startAt]="startAt"
    [maxDate]="maxDate" />`,
  imports: [MatDatepickerModule, MatNativeDateModule],
})
class CalendarHostComponent {
  readonly header = FilterCalendarHeaderComponent;
  readonly startAt = new Date(2024, 10, 15);
  readonly maxDate = new Date(2026, 11, 1);
  readonly calendar = viewChild.required<MatCalendar<Date>>(MatCalendar);
}

describe('FilterCalendarHeaderComponent', () => {
  let fixture: ComponentFixture<CalendarHostComponent>;
  let compiled: HTMLElement;

  /** Queried on demand, so assertions never hold a stale element. */
  const periodButton = () =>
    compiled.querySelector('.mat-calendar-period-button') as HTMLButtonElement;
  const previousButton = () =>
    compiled.querySelector(
      '.mat-calendar-previous-button'
    ) as HTMLButtonElement;
  const nextButton = () =>
    compiled.querySelector('.mat-calendar-next-button') as HTMLButtonElement;
  /** Text that sighted users read on the period button. */
  const shownPeriod = () =>
    (periodButton().textContent ?? '').replace(/\s+/g, ' ').trim();

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [CalendarHostComponent] });
    fixture = TestBed.createComponent(CalendarHostComponent);
    compiled = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  it('should replace the default header of the calendar', () => {
    expect(compiled.querySelector('app-filter-calendar-header')).not.toBeNull();
    expect(compiled.querySelector('mat-calendar-header')).toBeNull();
  });

  describe('period button (WCAG 2.5.3 Label in Name)', () => {
    it('should be named by the month it shows, then by its action', () => {
      expect(shownPeriod()).toBe('NOV 2024');
      expect(periodButton().getAttribute('aria-label')).toBe(
        'NOV 2024, Choose month and year'
      );
    });

    it('should be named by the year it shows in the year view', () => {
      fixture.componentInstance.calendar().currentView = 'year';
      fixture.detectChanges();

      expect(shownPeriod()).toBe('2024');
      expect(periodButton().getAttribute('aria-label')).toBe(
        '2024, Choose date'
      );
    });

    it('should be named by the years it shows in the multi-year view', () => {
      periodButton().click();
      fixture.detectChanges();

      expect(shownPeriod()).toBe('2003 \u2013 2026');
      expect(periodButton().getAttribute('aria-label')).toBe(
        '2003 \u2013 2026, Choose date'
      );
    });

    it('should follow the month shown with "Previous month" and "Next month"', () => {
      previousButton().click();
      fixture.detectChanges();

      expect(periodButton().getAttribute('aria-label')).toBe(
        'OCT 2024, Choose month and year'
      );

      nextButton().click();
      nextButton().click();
      fixture.detectChanges();

      expect(periodButton().getAttribute('aria-label')).toBe(
        'DEC 2024, Choose month and year'
      );
    });

    it('should not be described by the period it is already named by', () => {
      expect(periodButton().hasAttribute('aria-describedby')).toBeFalse();
    });
  });

  it('should politely announce the month shown after "Next month"', () => {
    const liveRegion = compiled.querySelector(
      '.mat-calendar-controls [aria-live]'
    ) as HTMLElement;
    expect(liveRegion.getAttribute('aria-live')).toBe('polite');

    nextButton().click();
    fixture.detectChanges();

    expect(compiled.querySelector('.mat-calendar-controls [aria-live]'))
      .withContext('the same live region, so it is announced')
      .toBe(liveRegion);
    expect(liveRegion.textContent?.trim()).toBe('DEC 2024');
  });

  it('should keep the names of the "Previous month" and "Next month" buttons', () => {
    expect(previousButton().getAttribute('aria-label')).toBe('Previous month');
    expect(nextButton().getAttribute('aria-label')).toBe('Next month');
  });

  it('should report "Next month" unavailable on the month of the max date', () => {
    expect(nextButton().getAttribute('aria-disabled')).toBeNull();

    fixture.componentInstance.calendar().activeDate = new Date(2026, 11, 1);
    fixture.detectChanges();

    expect(nextButton().getAttribute('aria-disabled')).toBe('true');
  });
});
