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
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCalendarHeader } from '@angular/material/datepicker';
import { MatTooltipModule } from '@angular/material/tooltip';

/**
 * Header of the date range calendar in the Reports filter dialog. It keeps the
 * markup, styles, and behavior of `MatCalendarHeader`, but names the period
 * button by the period it shows, then by its action, e.g. "NOV 2026, Choose
 * month and year". `MatCalendarHeader` names it "Choose month and year" only,
 * which leaves out its visible label (WCAG 2.5.3 Label in Name).
 */
@Component({
  selector: 'app-filter-calendar-header',
  templateUrl: './filter-calendar-header.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatTooltipModule],
})
export class FilterCalendarHeaderComponent extends MatCalendarHeader<Date> {
  /**
   * Accessible name of the period button: the period it shows, e.g.
   * "NOV 2026" or "2003 – 2026", then what it does.
   */
  get periodButtonName(): string {
    return `${this.periodButtonText}, ${this.periodButtonLabel}`;
  }
}
