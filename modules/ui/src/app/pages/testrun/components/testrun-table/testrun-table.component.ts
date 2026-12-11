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
  ChangeDetectionStrategy,
  Component,
  Input,
  inject,
} from '@angular/core';
import { _IdGenerator } from '@angular/cdk/a11y';
import {
  getResultDetails,
  IResult,
  StatusOfTestResult,
  StatusResultClassName,
} from '../../../../model/testrun-status';
import { CalloutType } from '../../../../model/callout-type';
import { TestRunService } from '../../../../services/test-run.service';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatRippleModule } from '@angular/material/core';
import { TestResultDialogComponent } from '../test-result-dialog/test-result-dialog.component';

@Component({
  selector: 'app-testrun-table',
  templateUrl: './testrun-table.component.html',
  styleUrls: ['./testrun-table.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatToolbarModule,
    MatProgressBarModule,
    MatDialogModule,
    MatInputModule,
    MatTableModule,
    MatRippleModule,
    ReactiveFormsModule,
    MatTooltipModule,
  ],
})
export class TestrunTableComponent {
  private readonly testRunService = inject(TestRunService);
  public readonly CalloutType = CalloutType;
  @Input() dataSource!: IResult[] | undefined;
  /**
   * Whether tests are still running, or stopping, so their results can still
   * change. The instructions above the table wait until testing ends.
   */
  @Input() testsRunning = false;
  dialog = inject(MatDialog);
  /** Describes the table by the visible instructions above it, if shown. */
  readonly instructionsId = inject(_IdGenerator).getId(
    'app-testrun-table-instructions-'
  );

  displayedColumns: string[] = [
    'name',
    'description',
    'result',
    'requiredResult',
    'clickableIcon',
  ];

  onRowSelected(testResult: IResult) {
    this.dialog.open(TestResultDialogComponent, {
      // Named by its `mat-dialog-title`, the test name, which an `ariaLabel`
      // would override. Exposes the page behind as inert to assistive
      // technologies.
      ariaModal: true,
      data: {
        testResult,
      },
      autoFocus: true,
      hasBackdrop: true,
      disableClose: true,
      panelClass: ['simple-dialog'],
    });
  }

  /**
   * Whether the test result dialog has more to show for the result: steps to
   * resolve on a non-compliant or error row, or the details of an error.
   * Details of other results are already shown in full under the description.
   */
  hasResultDetails(testResult: IResult): boolean {
    if (!testResult.name) {
      return false;
    }
    const isNonCompliantOrError =
      testResult.result === StatusOfTestResult.NonCompliant ||
      testResult.result === StatusOfTestResult.Error;
    return (
      (isNonCompliantOrError && !!testResult.recommendations?.length) ||
      (testResult.result === StatusOfTestResult.Error &&
        !!getResultDetails(testResult))
    );
  }

  /**
   * Whether any result has a details button, which the instructions above the
   * table are about.
   */
  hasAnyResultDetails(results: readonly IResult[]): boolean {
    return results.some(result => this.hasResultDetails(result));
  }

  /**
   * Whether any test row in the table is still running or has not started yet.
   */
  hasActiveTests(results: readonly IResult[]): boolean {
    return results.some(
      result =>
        result.result === StatusOfTestResult.InProgress ||
        result.result === StatusOfTestResult.NotStarted
    );
  }

  /**
   * Whether the instructions above the table should be shown: only when tests
   * are no longer running, no rows remain In Progress / Not Started, and at
   * least one non-compliant or error row has a details button.
   */
  canShowInstructions(results: readonly IResult[]): boolean {
    return (
      !this.testsRunning &&
      !this.hasActiveTests(results) &&
      this.hasAnyResultDetails(results)
    );
  }

  /** Details shown under the description, or `''` when there are none. */
  getDetails(testResult: IResult): string {
    return getResultDetails(testResult);
  }

  /** Unique accessible name, also shown as the tooltip, of a details button. */
  getDetailsButtonLabel(testResult: IResult): string {
    return testResult.recommendations?.length
      ? `View test details and steps to resolve for ${testResult.name}`
      : `View test details for ${testResult.name}`;
  }

  isClickableRow = (i: number, row: IResult) => this.hasResultDetails(row);

  public getResultClass(result: string): StatusResultClassName {
    return this.testRunService.getResultClass(result);
  }

  public getRequiredResultClass(result: string): string {
    if (!result) {
      return '';
    }
    return result.split(' ').join('-').toLowerCase();
  }

  public trackTest(index: number, item: IResult) {
    return item.name + item.result;
  }

  public isNonCompliant(result: string) {
    return result === StatusOfTestResult.NonCompliant;
  }
}
