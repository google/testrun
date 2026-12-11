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
import { By } from '@angular/platform-browser';
import { MatTooltip } from '@angular/material/tooltip';

import { DownloadReportPdfComponent } from './download-report-pdf.component';
import { MOCK_PROGRESS_DATA_COMPLIANT } from '../../mocks/testrun.mock';

describe('DownloadReportComponent', () => {
  let component: DownloadReportPdfComponent;
  let fixture: ComponentFixture<DownloadReportPdfComponent>;

  describe('Class tests', () => {
    beforeEach(() => {
      TestBed.configureTestingModule({
        imports: [DownloadReportPdfComponent],
      });
      fixture = TestBed.createComponent(DownloadReportPdfComponent);
      component = fixture.componentInstance;
    });

    it('should create', () => {
      expect(component).toBeTruthy();
    });
  });

  describe('DOM tests', () => {
    let compiled: HTMLElement;

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        imports: [DownloadReportPdfComponent],
      }).compileComponents();
      fixture = TestBed.createComponent(DownloadReportPdfComponent);
      compiled = fixture.nativeElement as HTMLElement;
      component = fixture.componentInstance;
    });

    describe('with not data provided', () => {
      beforeEach(() => {
        (component.data as unknown) = null;
        fixture.detectChanges();
      });

      it('should not have content', () => {
        const downloadReportLink = compiled.querySelector(
          '.download-report-link'
        );

        expect(downloadReportLink).toBeNull();
      });
    });

    describe('with data provided', () => {
      beforeEach(() => {
        component.data = MOCK_PROGRESS_DATA_COMPLIANT;

        fixture.detectChanges();
      });

      it('should have download report link', () => {
        const downloadReportLink = compiled.querySelector(
          '.download-report-link'
        ) as HTMLAnchorElement;

        expect(downloadReportLink).not.toBeNull();
        expect(downloadReportLink.href).toContain('/report/123');
        expect(downloadReportLink.download).toEqual(
          'delta_03-din-cpu_1.2.2_compliant_22_jun_2023_9:20'
        );
      });

      describe('accessible name', () => {
        const NAME =
          'Download PDF report for Testrun # Delta 03-DIN-CPU 1.2.2 22 Jun 2023 9:20';
        let downloadReportLink: HTMLAnchorElement;

        beforeEach(() => {
          downloadReportLink = compiled.querySelector(
            '.download-report-link'
          ) as HTMLAnchorElement;
        });

        it('should name the link by its action, file type, and testrun instead of the report file name', () => {
          const name = downloadReportLink.getAttribute('aria-label');

          expect(name).toBe(NAME);
          expect(name).not.toBe(downloadReportLink.download);
        });

        it('should show the name in the tooltip without repeating it as a description', async () => {
          await fixture.whenStable(); // AriaDescriber updates aria-describedby asynchronously
          const tooltip = fixture.debugElement
            .query(By.css('.download-report-link'))
            .injector.get(MatTooltip);

          expect(tooltip.message).toBe(NAME);
          expect(
            downloadReportLink.hasAttribute('aria-describedby')
          ).toBeFalse();
        });
      });
    });
  });
});
